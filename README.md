# LOONS SANTA 🎅
*Where Loons Meets Christmas Magic* — the Loonslab Christmas universe.

See [docs/PLAN.md](docs/PLAN.md) for architecture, design system, assets, phases and risks.

## Requirements
Node 20.19+ (tested on 24.15.0). On Windows with nvm, if your global default stays on an older Node, use **`dev.cmd`** — it runs the project on Node 24 without changing your global version. Or switch only the current PowerShell window:
```powershell
$env:Path = "$env:LOCALAPPDATA\nvm\v24.15.0;$env:Path"
```

## First-time setup
```bash
npm install          # from the repo root (npm workspaces: packages/shared, client, server)
npm run setup        # creates server/prisma/dev.db (SQLite), generates Prisma Client, seeds demo accounts
```
`server/.env` is optional in development (see `server/.env.example`); production must set `JWT_ACCESS_SECRET`.

## Run
```bash
npm run dev          # API (http://localhost:4000) + web app (http://localhost:5173) together
                     # Windows with old global Node: .\dev.cmd
npm run typecheck    # shared + client + server
npm run build        # production build of all three
```

Database helpers (run from `server/` or with `--workspace server`): `db:migrate`, `db:seed`, `db:reset`, `db:studio`.

### Demo accounts (development only)
All use the password **`LoonsSanta2026!`** (override with `SEED_PASSWORD`). The login page has one-click buttons for these.

| Email | Role |
|---|---|
| santa@loons.test | Super Admin |
| admin@loons.test | Admin |
| elf@loons.test | Moderator |
| explorer@loons.test, ivy@, rudy@, snow@ | Employee |

## Deploy (Netlify + Vercel + Render + Turso, free)

- **Website:** Netlify ([netlify.toml](netlify.toml)). It forwards `/api/*` to Vercel, so the login cookie stays on the website's address.
- **API:** Vercel, with Root Directory `server` ([server/vercel.json](server/vercel.json), [server/api/index.js](server/api/index.js)).
- **Live multiplayer games:** Render ([render.yaml](render.yaml)), the same server code kept running so game rooms stay in memory. The website connects to it directly (`VITE_LIVE_URL` in netlify.toml). The free plan sleeps after 15 idle minutes, so the first game of the day waits about a minute.
- **Database:** Turso. The Vercel build applies new migrations with [server/scripts/turso-migrate.mjs](server/scripts/turso-migrate.mjs).

| Where | Environment variables |
|---|---|
| Vercel (Production only) | `DATABASE_URL` (`libsql://...`), `TURSO_AUTH_TOKEN`, `JWT_ACCESS_SECRET` (32+ characters), `API_PROXY_SECRET`, `TRUST_PROXY=1`, `CLIENT_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` (10+ characters) |
| Netlify | `API_PROXY_SECRET` (same value as on Vercel) |
| Render | `DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_ACCESS_SECRET` (all the same as on Vercel). `CLIENT_ORIGIN` is set in render.yaml |

Don't set `NODE_ENV` on Vercel: the build would skip the dev packages it needs. To switch live games off, set `VITE_LIVE_GAMES = "off"` in netlify.toml instead of `VITE_LIVE_URL`.

**Changing the schema later:** edit `schema.prisma`, run `npm run db:migrate --workspace server`, commit the new migration and merge to `main`.

## Phases 3–5 status: every building works
All features run on the real API and database; points are awarded and checked on the server.

| Building | What works |
|---|---|
| **Magic Tree** `/village/christmas-tree` | Design an ornament (5 shapes, 8 colours, a wish), watch it fly onto the shared tree; up to 3 each; participation stats; moderators can remove ornaments. +30 pts for your first. |
| **Wish Wall** `/village/wish-wall` | Wishes, thanks, memories, goals; anonymous posting; 4 reactions; filters + "most loved"; moderators hide posts (audited). +10 pts first post a day. |
| **Secret Santa gift exchange** `/village/santa-room` + `/admin/secret-santa` | Admins create an exchange (name, budget, date), pick participants and draw names. Everyone lands in one random gift chain (no self-gifts, no simple swaps). Each person opens a gift box, a name reel spins and lands on their giftee, plus their wish list. Only the giver can ever see a pair (not even admins); admins see who has opened their mission and can reveal all Santas after the exchange. |
| **Secret Santa letters** `/village/santa-room` | Send signed or secret letters with 4 envelope designs; inbox with envelope-opening animation; sent list with "opened" status; report → hidden + audit log. +15 pts first letter a day. |
| **Game Arcade** `/village/games` | Santa's Wheel (daily, server picks prize), Christmas Quiz (daily, 5 questions), Coding Challenge (daily, 3 riddles), Memory Match and Reindeer Racing (3 rewarded runs a day, impossible results rejected). |
| **Live multiplayer** `/village/games/live` | Real-time games over Socket.IO for up to 60 players (tested with 17). **Christmas Trivia Live**: everyone answers at once, speed + streak scoring, reveal chart, live leaderboard, podium; solo or 2–4 teams (team score = members' average). **Reindeer Tug of War**: two teams tap or press Space to pull; force is taps per member (fair for uneven teams), +25% when ≥80% of a team pulls together, MVPs, best of 3, max 15 taps/s per player. **Snowball Showdown** (3D, React Three Fiber): two teams of elves in a snowy arena with forts and trees; grab presents and carry them to your sleigh, snowballs freeze rivals for 3 s and make them drop what they carry, walk into a frozen teammate to thaw them, carriers can't throw (so teams escort), and a golden present worth 3 appears every 40 s. Pick a 1½, 2 or 3 minute match. WASD/arrows + click/Space to throw on desktop, joystick + auto-aim THROW button on phones, follow or whole-arena camera (good for the big screen). The server simulates at 20 Hz (rules shared in `packages/shared/src/snowball.ts`); your own elf moves instantly in the browser and the server checks speed and walls. Players can join mid-match. Points: 40 for the winners, 15 for everyone else who played (25 each on a draw), +10 for each team's MVP. **Elf Kart Rally** (3D, everyone for themselves): 1–3 laps round a snowy valley with road, slippery snow, slow mud and sand and a bumpy rock garden; obstacles, boost pads and gifts; six checkpoint arches per lap that must be passed in order (shortcuts don't count); a HIT button that lights up when a rival is within reach and spins them out. Each browser drives its own kart and the server checks every move (rules and physics shared in `packages/shared/src/kart.ts`). Points: 50 / 35 / 25 for the podium, 15 for finishing, 10 for racing. Join by 4-letter code or link, host can invite everyone, floating emoji reactions, play again. **Practice bots**: the host can add up to 20 bots in the lobby (+1/+3/+5) to try either game alone; bots answer and pull at human-ish speed, never earn points, and a question closes as soon as every real person has answered. Rooms live in server memory (one API instance; add the Socket.IO Redis adapter to scale out). |
| **Leaderboard** | Podium, top 10, your rank and gap to the next person, team standings by average. |
| **Awards Castle** | 8 categories, one vote each (changeable), no self-votes; results revealed at noon on Christmas Eve (admins see live tallies). +5 pts per category. |
| **Gift Shop** | 8 rewards bought with points; stock limits; one claim per reward; claims list. |
| **Photo Studio** | Camera or upload, 5 frames, draggable emoji stickers, caption, download PNG. Nothing is uploaded. |
| **Notifications** | Real bell (letters, reactions, claims), village badges and "Today in the village" from live data, refreshed every 30 s. |

Still to come: real-time push (Socket.IO), admin moderation queue UI and reward fulfilment (Phase 6), automated tests (Phase 7).

## Phase 2 status — auth, profiles, database
- **Database:** Prisma 7 on SQLite (`server/prisma/schema.prisma`): `User`, `RefreshToken`, `PointTransaction` (Santa points are a ledger with idempotency keys, never a counter), `AuditLog`. Kept MySQL-compatible; switching is described at the top of the schema.
- **Auth:** email + password (bcrypt). 15-minute JWT access token kept in memory only, plus a 7-day httpOnly, `SameSite=Strict` refresh cookie scoped to `/api/auth`. Refresh tokens rotate on every use; reusing an old one ends that whole login (theft detection). Two tabs refreshing at once is handled without logging anyone out. Login is rate-limited (10 failures / 15 min / IP).
- **Roles:** `EMPLOYEE < MODERATOR < ADMIN < SUPER_ADMIN`, enforced on the server with `requireRole()`. Role changes are Super-Admin-only, can't target yourself, and are written to `AuditLog`.
- **Shared contracts:** `packages/shared` holds the zod schemas, roles and API types used by both the login/profile forms and the API.
- **API:** `POST /api/auth/login|refresh|logout`, `GET|PATCH /api/users/me`, `GET /api/users` (Admin+), `PATCH /api/users/:id/role` (Super Admin). `/api/village` now requires sign-in.
- **Client:** themed `/login` page; `/village/*` requires sign-in and `/admin` requires Admin (both redirect back after login); the session survives reloads; real `/village/profile` page (name, title, team, bio, avatar colour, points, sign out); top bar and village panel show the signed-in employee; admin portal shows the live employee directory.
- Still mocked: notifications (Phase 3).

## Phase 1 status
- `/welcome` cinematic landing: parallax night village, giant lit tree, sleigh flight, elves, snowfall, live countdown, opt-in music + SFX (synthesised, no autoplay), loading veil, enter transition.
- `/village` interactive 3D village (React Three Fiber): 8 hoverable/clickable buildings with labels, activity badges and fly-to camera; mini-map, profile summary, activity feed. Phones and no-WebGL browsers get an illustrated card village.
- All building routes resolve to on-brand destination pages listing what opens in later phases. `/admin` shell, 404 page.
