import { createHash } from 'node:crypto';

export function createVkSender({ token, peerId, apiVersion = '5.199', fetchImpl = fetch, timeout = 8000 }) {
  return async function sendContact(contact) {
    if (!token || !/^[1-9]\d*$/.test(String(peerId ?? ''))) {
      const error = new Error('VK is not configured');
      error.code = 'NOT_CONFIGURED';
      throw error;
    }
    const randomId = (createHash('sha256').update(contact.requestId).digest().readUInt32BE() & 0x7fffffff) || 1;
    const message = [
      'Новая заявка с podoved.ru',
      `Имя: ${contact.name}`, `Телефон: ${contact.phone}`,
      `Согласие на обработку данных: получено (версия ${contact.consentVersion})`,
      `Время: ${new Date().toISOString()}`, `Номер заявки: ${contact.requestId}`,
    ].join('\n');
    const response = await fetchImpl('https://api.vk.com/method/messages.send', {
      method: 'POST', signal: AbortSignal.timeout(timeout),
      body: new URLSearchParams({ access_token: token, v: apiVersion, peer_id: String(peerId), random_id: String(randomId), message }),
    });
    if (!response.ok) throw new Error('VK request failed');
    const body = await response.json();
    // VK documents both the legacy integer and per-recipient response formats.
    const receipt = Array.isArray(body?.response) ? body.response.find(item => item?.peer_id === Number(peerId)) : null;
    const validId = value => Number.isSafeInteger(value) && value >= 0;
    const accepted = validId(body?.response) || (receipt && !receipt.error && validId(receipt.message_id) && validId(receipt.conversation_message_id));
    if (body?.error || !accepted) throw new Error('VK did not confirm delivery');
  };
}
