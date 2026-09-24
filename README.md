# CoWordle

CoWordle is a live multiplayer five-letter word game. The main product keeps
every shipped mode active:

- Classic and four-team Classic
- Word Rush
- Survival
- Relay Race
- Secret Word
- Duel
- Hard and Hardcore play styles

Players can create public or private rooms, select room rules, use room chat,
share invite links, or play the Daily Word without an account.

## Production

- Frontend: <https://play-cowordle.vercel.app>
- Frontend root: `client/`
- Backend root: `server/`

The frontend connects directly to the backend and upgrades to WebSocket.
If the default backend cannot be reached, it falls back to the existing Vercel
HTTP polling proxy. `VITE_SOCKET_URL` optionally overrides the backend at build
time and disables that automatic fallback. `CLIENT_ORIGINS` on the backend must
allow the frontend origin. The production hostname is already allowed.

The backend stores room snapshots in Redis when `REDIS_URL` is configured and
restores recent rooms after a restart. Players reconnect using a browser-stored
session token. Render Free can still sleep after inactivity, so the first
connection after a cold start can take about a minute.

## Local verification

```powershell
npm.cmd run check
npm.cmd run test:e2e
```

Install a browser once with `npx playwright install chromium`, or set
`PLAYWRIGHT_CHANNEL=msedge` to use installed Edge. The E2E suite starts isolated
local servers and checks desktop/mobile input, timeouts, countdowns, disconnects,
and the production proxy fallback without changing the live site.

See [RELEASE_CHECK.md](RELEASE_CHECK.md) for the measured performance changes,
release verification and infrastructure limitations. The performance release
is deployed to both Vercel and Render; the owner chose to retain free hosting.
