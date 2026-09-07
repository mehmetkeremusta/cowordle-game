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

The frontend proxies health and Socket.IO traffic through the same Vercel
origin. The backend URL is therefore not exposed to browsers as their gameplay
destination.

The current room engine stores rooms in process memory. A free-host restart can
end active rooms; persistent storage is a future production hardening task.

## Local verification

```powershell
npm.cmd run check
```
