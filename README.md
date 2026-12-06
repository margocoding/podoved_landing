# podoved_landing
Лендинг услуг подологии

## Установка

Node.js 22.9+.

```sh
npm ci
```

Скопировать `.env.example` в `.env.local` и заполнить:

- `VK_ACCESS_TOKEN` — ключ сообщества с правом отправки сообщений.
- `VK_PEER_ID` — ID получателя или беседы. Получатель должен разрешить сообщения сообщества; для беседы сообщество нужно добавить в неё.
- `ALLOWED_ORIGINS` — адреса сайта через запятую. Для локального запуска добавить `http://127.0.0.1:4210`.

## Локальный запуск

В первом терминале:

```sh
npm run start:api
```

Во втором:

```sh
npm run dev -- --host 127.0.0.1 --port 4210
```

Сайт: http://127.0.0.1:4210. Запросы `/api` проксируются на порт 4211.

## Сборка и запуск на сервере

```sh
npm run build
```

Готовый сайт находится в `dist`. Существующий `Dockerfile` собирает сайт и запускает Nginx на порту 3000.

API запустить отдельно командой `npm run start:api` из корня проекта через используемый на сервере менеджер процессов. Настройки берутся из `.env.local`.

Во внешнем Nginx добавить маршрут формы. Пример для Nginx и API на одном сервере:

```nginx
location = /api/contact {
    client_max_body_size 8k;
    proxy_pass http://127.0.0.1:4211;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 12s;
}
```

Для такого proxy установить `TRUST_PROXY=true`. Если Nginx работает в отдельном контейнере, указать доступный ему приватный адрес API в `proxy_pass` и настроить `CONTACT_HOST`.
