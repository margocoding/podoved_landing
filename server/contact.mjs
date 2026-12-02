import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { validateContact } from '../shared/contact.mjs';

const MAX_BODY_BYTES = 8192;
const RATE_WINDOW = 10 * 60 * 1000;
const DEDUPE_WINDOW = 24 * 60 * 60 * 1000;

function readBody(request) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    request.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) { chunks.length = 0; reject(Object.assign(new Error('Body too large'), { status: 413 })); }
      else chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

export function createContactServer({ sendContact, allowedOrigins, trustProxy = false, rateLimit = 5, now = Date.now, onError = () => {} }) {
  const rates = new Map();
  const requests = new Map();
  const origins = new Set(allowedOrigins);

  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const reply = (status, body) => {
      if (response.writableEnded || response.destroyed) return;
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(body));
    };
    if (request.url?.split('?')[0] !== '/api/contact') return reply(404, { error: 'Страница не найдена.' });
    const origin = request.headers.origin;
    if (!origin || !origins.has(origin)) return reply(403, { error: 'Отправьте заявку через форму на сайте.' });
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    if (request.method === 'OPTIONS') {
      response.writeHead(204, { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
      return response.end();
    }
    if (request.method !== 'POST') { response.setHeader('Allow', 'POST, OPTIONS'); return reply(405, { error: 'Метод не поддерживается.' }); }
    if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') return reply(415, { error: 'Неверный формат запроса.' });
    const time = now();
    for (const [key, value] of rates) if (value.expires <= time) rates.delete(key);
    for (const [key, value] of requests) if (value.expires <= time) requests.delete(key);
    const forwarded = trustProxy ? request.headers['x-forwarded-for']?.split(',')[0].trim() : undefined;
    const ip = forwarded || request.socket.remoteAddress || 'unknown';
    const rate = rates.get(ip) ?? { count: 0, expires: time + RATE_WINDOW };
    if (rate.count >= rateLimit || (!rates.has(ip) && rates.size >= 10000)) {
      response.setHeader('Retry-After', String(Math.ceil((rate.expires - time) / 1000)));
      return reply(429, { error: 'Слишком много попыток. Попробуйте через 10 минут или позвоните.' });
    }
    rate.count += 1;
    rates.set(ip, rate);
    try {
      const parsed = JSON.parse(await readBody(request));
      const result = validateContact(parsed);
      if (result.error) return reply(400, { error: result.error });
      const contact = result.value;
      const fingerprint = createHash('sha256').update(JSON.stringify([contact.name, contact.phone, contact.consentVersion])).digest('hex');
      let existing = requests.get(contact.requestId);
      if (existing && existing.fingerprint !== fingerprint) return reply(409, { error: 'Данные заявки изменились. Обновите страницу.' });
      if (!existing) {
        if (requests.size >= 5000) return reply(503, { error: 'Форма временно недоступна. Пожалуйста, позвоните.' });
        existing = { fingerprint, expires: time + DEDUPE_WINDOW, promise: Promise.resolve().then(() => sendContact(contact)) };
        requests.set(contact.requestId, existing);
      }
      try {
        await existing.promise;
        return reply(200, { ok: true });
      } catch (error) {
        requests.delete(contact.requestId);
        // Never log tokens, names, phone numbers or the VK response body.
        onError({ requestId: contact.requestId, code: error?.code === 'NOT_CONFIGURED' ? 'NOT_CONFIGURED' : 'DELIVERY_FAILED' });
        return reply(error?.code === 'NOT_CONFIGURED' ? 503 : 502, { error: 'Не удалось подтвердить отправку. Попробуйте позже или позвоните.' });
      }
    } catch (error) {
      if (error?.status === 413) return reply(413, { error: 'Слишком большой запрос.' });
      return reply(400, { error: 'Проверьте данные формы.' });
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  return server;
}
