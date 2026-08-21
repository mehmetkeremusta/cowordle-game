# CoWordle

CoWordle is a no-sign-up, real-time five-letter word game for up to eight players. The launch scope is intentionally limited to Classic multiplayer matches and the Daily Word.

## Requirements

- Node.js 22.18+
- npm 10+
- Redis for production scale-out and restart-safe room state

## Local development

```bash
npm install
npm run dev
```

Client: `http://localhost:5173`
Server health: `http://localhost:3001/health`

## Environment

Server variables:

```dotenv
NODE_ENV=production
PORT=3001
REDIS_URL=redis://default:password@host:6379
ALLOWED_ORIGINS=https://cowordle-client.vercel.app,https://your-domain.example
```

Client build variables:

```dotenv
VITE_SOCKET_URL=https://your-api.example
# Optional privacy-safe event collector; omit to disable remote analytics.
VITE_ANALYTICS_ENDPOINT=https://your-analytics.example/events
```

`REDIS_URL` is required when more than one server instance is used. It powers both the Socket.IO adapter and shared room storage. `ALLOWED_ORIGINS` must list exact frontend origins separated by commas.

## Verification

```bash
npm run lint
npm test
npm run build
npm run test:e2e
npm run test:load
npm audit
```

The E2E suite starts the client and server automatically. `test:load` expects a local server on port 3001 and runs a small 10-user Socket.IO smoke load. Use `npm run test:load:full --workspace=server` only against an authorized staging environment.

## Deployment

- Client: deploy `client/` to Vercel and set `VITE_SOCKET_URL` before building.
- Server: build with `npm run build --workspace=server`, start with `npm run start --workspace=server`, and configure the health check at `/health`.
- Redis: use a managed Redis instance with TLS where supported. Every server instance must use the same `REDIS_URL`.
- Run the GitHub Actions CI workflow before production deployment.

Do not run the full load profile against production without capacity planning and explicit authorization.
