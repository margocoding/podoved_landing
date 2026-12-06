import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createContactServer } from './contact.mjs';
import { createVkSender } from './vk.mjs';
import { CONSENT_VERSION } from '../shared/contact.mjs';

const origin = 'http://localhost:4210';
const payload = () => ({ name: 'Тест', phone: '8 (912) 000-00-00', consent: true, consentVersion: CONSENT_VERSION, requestId: randomUUID(), website: '' });
async function setup(t, options = {}) {
  const sent = [];
  const server = createContactServer({ allowedOrigins: [origin], rateLimit: 100, sendContact: async data => { sent.push(data); }, ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const url = `http://127.0.0.1:${server.address().port}/api/contact`;
  const post = (body = payload(), headers = {}) => fetch(url, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { sent, post, url };
}

test('valid callback normalizes phone and prevents concurrent duplicates', async t => {
  const { sent, post } = await setup(t);
  const data = payload();
  const responses = await Promise.all([post(data), post(data)]);
  for (const response of responses) { assert.equal(response.status, 200); assert.deepEqual(await response.json(), { ok: true }); }
  assert.equal(sent.length, 1);
  assert.equal(sent[0].phone, '+79120000000');
  assert.equal(sent[0].consentVersion, CONSENT_VERSION);
  assert.equal((await post({ ...data, name: 'Другое имя' })).status, 409);
});

test('rejects invalid input and missing consent before sending', async t => {
  const { sent, post } = await setup(t);
  for (const change of [{ consent: false }, { consentVersion: 'old' }, { name: '\n' }, { phone: '123' }, { phone: 'abc9120000000' }, { phone: '++79120000000' }, { phone: '7912+0000000' }, { requestId: '' }, { website: 'bot.example' }]) {
    assert.equal((await post({ ...payload(), ...change })).status, 400);
  }
  assert.equal((await post('{invalid')).status, 400);
  assert.equal((await post('x'.repeat(9000))).status, 413);
  assert.equal((await post(payload(), { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal(sent.length, 0);
});

test('enforces allowed origins and rate limit; ignores spoofed forwarding headers', async t => {
  const { post, url } = await setup(t, { rateLimit: 2 });
  assert.equal((await post(payload(), { Origin: 'https://other.example' })).status, 403);
  assert.equal((await post(payload(), { Origin: '' })).status, 403);
  assert.equal((await fetch(url, { method: 'OPTIONS', headers: { Origin: origin } })).status, 204);
  assert.equal((await post(payload(), { 'X-Forwarded-For': '1.1.1.1' })).status, 200);
  assert.equal((await post(payload(), { 'X-Forwarded-For': '2.2.2.2' })).status, 200);
  const blocked = await post(payload(), { 'X-Forwarded-For': '3.3.3.3' });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('Retry-After')) > 0);
});

test('a provider failure never becomes success; retry can recover', async t => {
  let attempts = 0;
  const { post } = await setup(t, { sendContact: async () => { if (++attempts === 1) throw new Error('Failure'); } });
  const data = payload();
  assert.equal((await post(data)).status, 502);
  assert.equal((await post(data)).status, 200);
  assert.equal(attempts, 2);
});

test('missing VK configuration returns unavailable without contacting VK', async t => {
  const { post } = await setup(t, { sendContact: createVkSender({ fetchImpl: () => { throw new Error('Must not call'); } }) });
  assert.equal((await post()).status, 503);
});

test('VK adapter sends server-side credentials and stable random_id; checks API errors', async () => {
  const calls = [];
  const data = payload();
  const sender = createVkSender({ token: 'test-token', peerId: '12345', fetchImpl: async (url, options) => { calls.push({ url, options }); return Response.json({ response: 101 }); } });
  await sender(data);
  await sender(data);
  assert.equal(calls[0].url, 'https://api.vk.com/method/messages.send');
  assert.equal(calls[0].options.body.get('access_token'), 'test-token');
  assert.equal(calls[0].options.body.get('peer_id'), '12345');
  assert.equal(calls[0].options.body.get('random_id'), calls[1].options.body.get('random_id'));
  assert.match(calls[0].options.body.get('message'), /Согласие на обработку данных: получено/);
  for (const response of [Response.json({ error: { error_code: 901 } }), Response.json({ response: null }), new Response('', { status: 500 })]) {
    await assert.rejects(createVkSender({ token: 'test-token', peerId: '12345', fetchImpl: async () => response })(data));
  }
  await assert.rejects(createVkSender({ token: 'test-token', peerId: '12345', fetchImpl: async () => { throw new DOMException('Timed out', 'TimeoutError'); } })(data));
});

test('VK accepts documented receipt formats and rejects failed or mismatched recipients', async () => {
  const data = payload();
  const send = body => createVkSender({ token: 'test-token', peerId: '12345', fetchImpl: async () => Response.json(body) })(data);
  await send({ response: 0 });
  await send({ response: [{ peer_id: 12345, message_id: 0, conversation_message_id: 37 }] });
  for (const response of [null, [], [{ peer_id: 67890, message_id: 1, conversation_message_id: 1 }], [{ peer_id: 12345, message_id: 0, conversation_message_id: 0, error: { code: 901 } }], [{ peer_id: 12345 }], '123', -1]) {
    await assert.rejects(send({ response }));
  }
});

test('VK request really times out when the transport does not respond', async () => {
  let aborted = false;
  const sender = createVkSender({ token: 'test-token', peerId: '12345', timeout: 15, fetchImpl: (_url, { signal }) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(Response.json({ response: 1 })), 1000);
    signal.addEventListener('abort', () => { aborted = true; clearTimeout(timer); reject(signal.reason); }, { once: true });
  }) });
  await assert.rejects(sender(payload()), { name: 'TimeoutError' });
  assert.equal(aborted, true);
});
