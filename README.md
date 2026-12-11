# Noesis

**A daily cognitive game built on psychometric research.** Three short games a day (3–5 min),
identical for every player worldwide, scored by a real IRT engine and growing a personal
Cognitive Graph — with streaks, XP, levels, Synapse points and an Arena with four difficulty
levels per game. Playing needs no account; once signed in, all progress (daily battery, XP,
streak, Synapse points, shop, Arena) belongs to the account and syncs automatically across
devices. Signing out brings back the progress played as a guest on that device.

## The games

| | Game | Construct (CHC) | Metric |
|---|---|---|---|
| G1 | Dual Echo — Dual N-Back | Working memory (Gwm) | d′ (log-linear) |
| G2 | Matrix — procedural progressive matrices | Fluid reasoning (Gf) | 3PL θ + latency |
| G3 | Switch — Stroop task-switching | Inhibition / flexibility | switch cost, inverse efficiency |
| G4 | Rotation — Shepard–Metzler 3D | Visuospatial (Gv) | 3PL θ, ms/° |
| G5 | Periphery — Schulte table | Speed (Gs) + attention | scan time |
| G6 | Deduction — logic grid | Deductive reasoning | 3PL θ, contradictions |
| G7 | Tower — Tower of London | Planning | ΔBFS excess moves |
| G8 | Sudoku — classic 9×9 (Arena only) | Deductive reasoning | solve time + 30 s per wrong digit |

Sudoku puzzles are generated with a unique solution and graded by the techniques a person needs
(singles → pairs and locked candidates → triples, X-wing, XY-wing). In the Arena every game has
four levels (Easy, Medium, Hard, Extra hard); Medium is the daily-battery game, and scores are
normed per level so the Arena Elo is fair at any difficulty.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine + generator tests (Vitest)
npm run build      # typecheck + production PWA build → dist/
```

Optional sync server (Phase 2):

```bash
cd server && npm install && npm start          # in-memory store on :8787
docker compose up                              # API + PostgreSQL + Redis
# then set VITE_API_URL=http://localhost:8787 in .env.local
```

Support: `node scripts/grant-ps.ts <username> <points>` (in `server/`, with `DATABASE_URL` set)
gives Synapse points back to an account; its devices pick them up on the next sync.

## Stack

- **Client:** Vite + React 19 + TypeScript (strict), React Router, Zustand persisted to IndexedDB
  (`idb-keyval`), installable offline PWA (`vite-plugin-pwa`: install button in Settings, iPhone/iPad steps,
  maskable icon, shortcuts and install-dialog screenshots; a new version waits for "Update",
  never reloading mid-game; see `src/lib/pwa.ts`), Inter variable font (self-hosted).
- **Determinism:** Mulberry32 seeded by the UTC date (`src/lib/prng.ts`).
- **Psychometrics:** `src/lib/psychometrics/` — 3PL IRT (D = 1.702), MAP θ, d′, norms → Z/T/percentile.
  See [docs/PSYCHOMETRICS.md](docs/PSYCHOMETRICS.md).
- **Identity:** guest-first; a non-extractable ECDSA P-256 device key is generated in IndexedDB on first
  visit. Every session is stored as an immutable record hashed with SHA-256.
- **Server:** Fastify (`server/`), signature + hash verification, biological-RT filter, grow-only merge,
  PostgreSQL schema in `server/schema.sql` (applied automatically on boot).
- **Accounts & social:** email/username + password (scrypt), Google and GitHub OAuth, bearer sessions,
  profiles with avatars, friendships, and daily / XP / streak leaderboards. Requires `DATABASE_URL`.

### Server environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string. Without it the API runs in memory and accounts are disabled. |
| `CLIENT_ORIGIN` | Front-end origin(s) allowed by CORS and as OAuth return targets, comma-separated. |
| `PUBLIC_URL` | Public URL of the API, used for OAuth redirect URIs. Defaults to Render's `RENDER_EXTERNAL_URL`. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Enables "Continue with Google". Redirect URI: `<PUBLIC_URL>/api/v1/auth/oauth/google/callback`. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Enables "Continue with GitHub". Callback URL: `<PUBLIC_URL>/api/v1/auth/oauth/github/callback`. |

## Project layout

```
src/
  lib/            prng, date, i18n (pt-BR / en), audio, crypto, records, share, sync
  lib/psychometrics/   irt, norms, scoring, sdt, normal (+ tests)
  lib/game/       battery selection, profile/graph math, rewards
  games/          one folder per game: logic.ts (pure, tested) + Component.tsx + css
  components/     GameShell, CognitiveGraph, Icon (custom SVG set), Logo, ui
  screens/        Home, Play, Results, Mind, Arena, ArenaPlay, Settings, Science,
                  Auth, AuthCallback, Profile, EditProfile, Friends, Ranking
  store/          Zustand store (IndexedDB)
server/           sync API
docs/             psychometric documentation
```

## Design rules (GDD §2)

Palette L0 `#121316` / L1 `#1A1C20` / L2 `#24272D`; accents sage `#5E8A75`, amber `#C29553`,
slate `#5B7B9A`, coral `#A65D57`. No pure black, no neon, **no emoji**: every icon is a custom
monochrome SVG (1.5 px stroke, round caps). Motion: `cubic-bezier(0.16, 1, 0.3, 1)`, 150–220 ms.

## Regenerating icons

`npm i -D sharp && node scripts/generate-icons.mjs`
