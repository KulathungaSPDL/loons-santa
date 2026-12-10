# LOONS SANTA 🎅
*Where Loons Meets Christmas Magic* — the Loons Lab Christmas universe.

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

## Phases 3–5 status: every building works
All features run on the real API and database; points are awarded and checked on the server.

| Building | What works |
|---|---|
| **Magic Tree** `/village/christmas-tree` | Design an ornament (5 shapes, 8 colours, a wish), watch it fly onto the shared tree; up to 3 each; participation stats; moderators can remove ornaments. +30 pts for your first. |
| **Wish Wall** `/village/wish-wall` | Wishes, thanks, memories, goals; anonymous posting; 4 reactions; filters + "most loved"; moderators hide posts (audited). +10 pts first post a day. |
| **Secret Santa** `/village/santa-room` | Send signed or secret letters with 4 envelope designs; inbox with envelope-opening animation; sent list with "opened" status; report → hidden + audit log. +15 pts first letter a day. |
| **Game Arcade** `/village/games` | Santa's Wheel (daily, server picks prize), Christmas Quiz (daily, 5 questions), Coding Challenge (daily, 3 riddles), Memory Match and Reindeer Racing (3 rewarded runs a day, impossible results rejected). |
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
