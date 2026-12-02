import { createContactServer } from './contact.mjs';
import { createVkSender } from './vk.mjs';

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'https://podoved.ru,https://www.podoved.ru').split(',').map(value => value.trim()).filter(Boolean);
const server = createContactServer({
  allowedOrigins,
  trustProxy: process.env.TRUST_PROXY === 'true',
  sendContact: createVkSender({ token: process.env.VK_ACCESS_TOKEN, peerId: process.env.VK_PEER_ID, apiVersion: process.env.VK_API_VERSION || '5.199' }),
  onError: ({ requestId, code }) => console.error(`Contact ${requestId}: ${code}`),
});

const port = Number(process.env.CONTACT_PORT || 4211);
const host = process.env.CONTACT_HOST || '127.0.0.1';
server.listen(port, host, () => console.log(`Contact API listening on ${host}:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
