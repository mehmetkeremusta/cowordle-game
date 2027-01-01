# CoWordle

[![CI](https://github.com/mehmetkeremusta/cowordle-game/actions/workflows/ci.yml/badge.svg)](https://github.com/mehmetkeremusta/cowordle-game/actions/workflows/ci.yml)

A real-time multiplayer five-letter word game for up to eight players. No sign-up: pick a nickname, share a room link and play, in English or Turkish.

**Play it live: [play-cowordle.vercel.app](https://play-cowordle.vercel.app/)**

![A four-player Classic match with the leaderboard, the player's board and live opponent boards](docs/screenshots/game.png)

Opponents' boards update live, but you only see their colors, never their letters.

The backend runs on a free tier, so the first connection after a quiet period can take about a minute.

## Screenshots

| Choose a mode | Round results | On your phone |
| :---: | :---: | :---: |
| <img src="docs/screenshots/modes.png" alt="Room setup with six game modes and the word language" width="360"> | <img src="docs/screenshots/results.png" alt="Round results with the target word and each player's points" width="360"> | <img src="docs/screenshots/mobile.png" alt="The same match on a phone with the on-screen keyboard" width="170"> |

## Game modes

| Mode | How it works |
| --- | --- |
| Classic | Everyone races to solve the same word over 5 rounds. Fewer guesses and faster solves score more. |
| Word Rush | Solve as many words in a row as you can in 180 seconds. |
| Survival | Green letters add 3 seconds, yellows add 1, and a missed word costs 15. Last player standing wins. |
| Relay Race | Up to four teams take 15-second turns on a shared team board. |
| 1v1 Duel | Two players alternate on six shared guesses, with 20 seconds per turn. |
| Secret Word | Players take turns setting the word for everyone else to solve. |
| Daily Word | An untimed daily puzzle, solo or in a shared room with friends. |

Rooms can be public or private. Hosts can choose the number of guesses (4–8), the time limit, Hard or Hardcore rules, team play and chat. Quick Match drops you straight into a standard Classic game.

## Tech stack

- **Client:** React 18, TypeScript, Vite, installable as a PWA
- **Server:** Node.js, Express, Socket.IO, TypeScript
- **Storage:** Redis for room state, with an in-memory option for local development
- **Testing:** Socket.IO multiplayer simulations, Playwright end-to-end tests, Artillery load tests
- **Hosting and CI:** Vercel (client), Render (server), GitHub Actions

Guesses in multiplayer games are checked on the server, and the target word stays hidden from the players solving it until the round ends.

## Getting started

You need Node.js 22.18 or newer and npm 10 or newer. Redis is not needed for local development.

```bash
git clone https://github.com/mehmetkeremusta/cowordle-game.git
cd cowordle-game
npm install
```

Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`, then start both apps:

```bash
npm run dev
```

- Client: `http://localhost:5173`
- Server health check: `http://localhost:3001/health`

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NODE_ENV` | server | Set to `production` when deployed |
| `PORT` | server | Server port, `3001` locally |
| `REDIS_URL` | server | Redis connection. Required in production unless `STORAGE_MODE=memory` |
| `STORAGE_MODE` | server | `memory` forces in-memory storage |
| `ENABLE_REDIS_ADAPTER` | server | `true` only when running several server instances |
| `ALLOWED_ORIGINS` | server | Exact client origins, separated by commas |
| `VITE_SOCKET_URL` | client | Server URL, read at build time |
| `VITE_ANALYTICS_ENDPOINT` | client | Optional event collector. Leave empty to disable |

### Checks

```bash
npm run check      # type checks, server tests and production build
npm run test:e2e   # Playwright browser tests, starts its own servers
npm run test:load  # small load test against a local server on port 3001
```

## Credits

CoWordle was built by two people, [Mehmet Kerem Usta](https://github.com/mehmetkeremusta) and [Ahmet Furkan Yaşar](https://github.com/ahmetfurkanyasarr), with the help of AI coding tools.
