# CoWordle Legacy

This branch preserves the last complete multi-mode CoWordle engine separately
from the Classic-only production application.

## Included modes

- Classic and Classic Team Play
- Word Rush
- Survival
- Relay Race
- Secret Word
- Duel
- Hardcore

## Deployment architecture

- Frontend: a separate Vercel project rooted at `client/`
- Backend: a separate Render Free web service rooted at `server/`
- Production CoWordle and its Redis data are not shared with Legacy.

The Vercel project must define `VITE_SOCKET_URL` with the Legacy Render URL.
The Render service must define `CLIENT_ORIGINS` with the exact public Vercel
origin. Multiple origins can be supplied as a comma-separated list.

Legacy intentionally uses its historical in-memory room engine. Rooms can be
lost when the free backend sleeps or restarts, so it is intended only for
private games with friends, not for the public production player pool.
