# LOONS SANTA — Architecture & Delivery Plan

> "Where Loons Meets Christmas Magic" — internal Christmas experience platform for Loons Lab.

## 1. Spec analysis (what matters most)

- **Two products in one repo:** an immersive *employee universe* (game-like, art-led) and a clean *admin portal* (data-led). They share auth, API and design tokens, but not layouts.
- **Trust boundary is the server.** Scores, points, rewards, votes, moderation and roles are all decided by the API. The client only *requests*.
- **Art is the product.** No image generator is wired in, so Phase 1 art is fully procedural (SVG + CSS + React Three Fiber primitives) with a single consistent style: soft rounded forms, warm emissive windows, navy/pine night palette, gold rim light. Commissioned or generated art can replace layers later without touching layout code.
- **Performance budget:** ordinary office laptops and phones. 3D only where it earns its keep (village, tree), always with a 2D fallback.

## 2. System architecture

```
 Browser (React SPA)                     Node API (Express + TS)                Data
 ┌─────────────────────────┐   REST    ┌──────────────────────────────┐   ┌───────────────┐
 │ Employee universe        │ ───────▶ │ /api/*  modules               │──▶│ MySQL (Prisma) │
 │  /welcome /village/*     │  JWT     │  auth · users · messages ·    │   └───────────────┘
 │ Admin portal /admin/*    │ ◀─────── │  games · quiz · wishes ·      │   ┌───────────────┐
 │ TanStack Query cache     │ Socket.IO│  ornaments · awards · rewards │──▶│ S3 storage     │
 │ R3F scenes (lazy)        │ ◀══════▶ │  leaderboard · notifications ·│   └───────────────┘
 └─────────────────────────┘           │  admin · audit                │   ┌───────────────┐
                                        │ middleware: helmet, cors,     │──▶│ Redis (later:  │
                                        │ rate-limit, zod, rbac, audit  │   │ rate limit,    │
                                        └──────────────────────────────┘   │ socket adapter)│
                                                                            └───────────────┘
```

- **Auth:** company SSO (OIDC) preferred; JWT access token (15 min, memory) + httpOnly refresh cookie. Socket.IO handshake authenticated with the same token; rooms per user / per role.
- **RBAC:** `EMPLOYEE < MODERATOR < ADMIN < SUPER_ADMIN`, enforced by `requireRole()` middleware on every route. Admin actions write `AuditLog`.
- **Game integrity:** `POST /games/sessions` issues a server session (seed, start time, nonce). `complete` validates duration, plausibility caps, and a unique `(sessionId)` completion; points are only ever written as `PointTransaction` rows with an idempotency key.
- **Shared contracts:** zod schemas in `packages/shared` used by both client forms and API validation. Dev resolves its TypeScript source through the `development` export condition; production builds read its compiled `dist/`.

## 3. Folder structure

```
loons-santa/
├─ client/                     React + TS + Vite
│  └─ src/
│     ├─ app/                  App.tsx · router.tsx · providers.tsx
│     ├─ assets/               fonts, audio, textures (webp/avif)
│     ├─ components/
│     │  ├─ common/            LoonsButton, GlassPanel, Countdown, Logo, SantaPoints…
│     │  ├─ navigation/        TopBar, BottomNav, MiniMap
│     │  ├─ animations/        Snowfall, Twinkles, PageTransition, ScreenWipe
│     │  ├─ characters/        Santa, Elf, Snowman, Reindeer, Penguin, Bear (SVG family)
│     │  ├─ dialogs/  notifications/
│     ├─ layouts/              WelcomeLayout · VillageLayout · AdminLayout
│     ├─ features/
│     │  ├─ welcome/  village/  secret-room/  games/{racing,memory-match,santa-wheel,
│     │  │   coding-challenge,quiz}/  wish-wall/  christmas-tree/  photo-studio/
│     │  ├─ awards/  leaderboard/  profile/  authentication/  admin/
│     ├─ services/             api client (axios), socket client
│     ├─ hooks/  context/  types/  utils/
│     └─ theme/                tokens.ts · theme.ts (MUI) · global.css
├─ server/                     Express + TS (+ Prisma in Phase 2)
│  └─ src/
│     ├─ index.ts  app.ts  config/
│     ├─ middleware/           auth, rbac, rateLimit, validate, error
│     └─ modules/<name>/       routes.ts · service.ts · schema.ts
└─ docs/PLAN.md
```

## 4. Design system

**Tokens** (`client/src/theme/tokens.ts`)

| Token | Value | Use |
|---|---|---|
| `night` | `#101B35` | primary background, sky |
| `night2` | `#17233E` | raised surfaces |
| `pine` | `#173C37` | secondary background, forests |
| `gold` | `#D8AE61` | highlights, focus rings, CTAs (sparingly) |
| `ruby` | `#B93643` | accents, notifications, Santa |
| `snow` | `#F5EBD6` | body text on dark, snow |
| `white` | `#FFFFFF` | headlines, glows |

- **Type:** Cormorant Garamond (display, 600/700) · Nunito Sans (body) · Inter SemiBold (buttons, labels, numbers). Fluid scale with `clamp()`.
- **Shape:** radius 12 / 20 / 28 / pill. **Elevation:** soft warm shadows (`0 20px 60px -20px rgba(0,0,0,.6)`) + optional gold inner glow. **Glass:** one recipe only (`rgba(16,27,53,.55)` + 14px blur + 1px gold/15% hairline), used for HUD and overlays, never stacked.
- **Motion:** Framer Motion for route/UI transitions (ease `[0.22,1,0.36,1]`, 400–700 ms); CSS keyframes for ambient loops (twinkle, glow, float); everything gated on `prefers-reduced-motion` and an in-app "calm mode".
- **Component library:** LoonsButton (gold / ruby / ghost), GlassPanel, IconButton (sound, music, notifications), Countdown, SantaPointsChip, AvatarBadge, BuildingCard, ActivityBadge, Snowfall (canvas), PageTransition, ComingSoon/Empty/Error/Skeleton states, MiniMap, TopBar, BottomNav.
- **Icons:** Lucide only, 1.75 stroke, gold or snow.

## 5. Asset list

| Asset | Phase 1 approach | Later upgrade |
|---|---|---|
| Night sky, aurora, moon, stars | SVG gradients + CSS animation | painted 4K WebP/AVIF |
| Mountains / hills / village skyline | layered SVG parallax | painted layers |
| Giant illuminated tree | SVG with animated bulbs + star | — |
| Santa sleigh + reindeer silhouette | SVG, path animation | Lottie |
| 6 characters (Santa, Elf, Snowman, Reindeer, Penguin, Bear) | consistent SVG family (shared proportions, palette) | stylised 3D renders (transparent PNG/WebP) or GLB |
| 8 village buildings | R3F procedural models (primitives, emissive windows) | GLB set (Draco/meshopt, < 300 KB each) |
| Snow particles | canvas 2D (welcome), instanced points (3D) | — |
| Ornament shapes (ball, star, bell, heart, snowflake) | instanced meshes / SVG | — |
| Envelope designs ×4, photo frames ×5 | SVG | illustrated PNG |
| Audio: ambient bells loop, UI chime | WebAudio synthesized (no files, no autoplay) | licensed loops |

## 6. Development phases

1. **Foundation (this delivery):** scaffold, theme, routing, layouts, welcome, 3D village + mobile cards, navigation, sound controls.
2. ✅ Auth, profiles, Express modules, Prisma schema + migrations + seed. *Delivered with email + password (SSO deferred: add an OIDC login route that issues the same session) and SQLite for local dev (MySQL-compatible schema).*
3. ✅ Secret Santa, Wish Wall, Christmas Tree, notifications. *Notifications poll every 30 s; Socket.IO push is still to do.*
4. ✅ Arcade: Quiz, Memory Match, Santa Wheel, Racing, Coding Challenge, point ledger.
5. ✅ Photo Studio, Awards & voting, Leaderboard, Gift Shop. *Achievements/badges not yet built.*
6. Admin portal, moderation, analytics, reports.
7. Tests (Vitest/RTL/Playwright), perf, a11y audit, deployment.

## 7. Technical risks & mitigations

| Risk | Mitigation |
|---|---|
| 3D village slow on office laptops / phones | Low-poly procedural geometry, capped DPR (≤1.75), no real-time shadows on low tier, `frameloop="demand"` option, lazy-loaded chunk; phones get illustrated 2D village + cards |
| WebGL unavailable / context lost | Feature-detect → same 2D card village |
| Hundreds of ornaments on the shared tree | `InstancedMesh` per shape, server-paginated, LOD; HTML labels only on hover |
| Score / reward cheating | Server sessions, plausibility checks, idempotent completions, rate limits; client never sends points |
| Duplicate votes / claims | DB unique constraints (`userId+categoryId`, `userId+rewardId`) |
| Anonymous messages abused | Sender always stored server-side, per-user rate limits, profanity filter, report → moderation queue |
| Photo uploads (privacy, malware) | Client-side compositing first (no upload needed), S3 presigned uploads with type/size checks, delete-my-photos |
| Bundle size (MUI + three + motion) | Route-level code splitting; three/drei only in village/tree chunks |
| Real-time fan-out | Socket.IO rooms; Redis adapter if horizontally scaled |
| Audio autoplay policy | Sound is opt-in, starts only after a click |
