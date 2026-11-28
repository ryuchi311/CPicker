# YouTube Comment Picker — Project Documentation

## 1. Architecture & Privacy

- **100% Client-Side Core**: The React + TypeScript + Tailwind SPA calls the YouTube Data API v3 (`https://www.googleapis.com/youtube/v3/`) directly from the user's browser. No shared `YOUTUBE_API_KEY` exists anywhere in this repository.
- **BYOK Security**:
  - The user's API key is sent via the `X-Goog-Api-Key` header (never in URLs).
  - Storage defaults to **This session only** (in-memory); **Remember on this device** uses `localStorage` with a clear security warning.
  - The key is never synced to any backend and never included in exports, audit logs, share links, or error reports (`redactKeys()`).
  - Strict Content Security Policy (`public/_headers` + build-time `<meta>` in `vite.config.ts`) with `script-src 'self'` and zero third-party scripts.
- **YouTube Terms Compliance**: Fetched comments live in browser memory only (no long-term server storage), YouTube attribution is displayed in the footer and exports, and a **Clear loaded data** button wipes all in-memory data.

---

## 2. Project Structure

```text
c:\CPicker\
├── index.html                 # App shell (loads /theme-init.js before paint)
├── run.bat                    # Windows one-click launcher (installs deps + opens dev server)
├── vite.config.ts             # Vite + React + Tailwind + build-time CSP injection
├── wrangler.toml              # Cloudflare Pages config (optional KV binding for login)
├── .env.example               # Template for optional Auth0 / Google OAuth env vars
├── public/
│   ├── _headers               # Production HTTP security headers & CSP
│   ├── favicon.svg            # App icon
│   └── theme-init.js          # Prevents light/dark flash on load (external for CSP)
├── functions/                 # Optional Cloudflare Pages Functions backend
│   ├── _lib/auth.ts           # HMAC-SHA256 session cookies + per-IP rate limiting
│   └── api/
│       ├── me.ts              # GET /api/me — session check
│       ├── data.ts            # GET/PUT/DELETE /api/data — saved projects, history, settings
│       └── auth/              # Google OAuth (openid email profile only)
│           ├── login.ts
│           ├── callback.ts
│           └── logout.ts
└── src/
    ├── main.tsx               # Root render + ErrorBoundary + OptionalAuth0Provider
    ├── App.tsx                # Stepper layout + theme sync
    ├── store.ts               # Zustand global state (key, quota, videos, filters, draw, auth)
    ├── hooks.ts               # Memoized filter pipeline & unique-author selectors
    ├── types.ts               # Entry, VideoInfo, Filters, AuditLog, DrawConfig types
    ├── lib/
    │   ├── youtube.ts         # URL/ID parser, Shorts detection, YouTube Data API v3 client
    │   ├── keyStorage.ts      # Memory / localStorage key store, masking, redaction
    │   ├── quota.ts           # Per-session Pacific-Time daily quota tracker (10,000/day)
    │   ├── filters.ts         # Filter pipeline (keywords, time presets, dedupe, multi-video)
    │   ├── keywords.ts        # Stop-word-filtered top keywords & hashtags
    │   ├── random.ts          # crypto.getRandomValues with rejection sampling
    │   ├── hash.ts            # SHA-256 canonical eligible-pool hashing
    │   ├── picker.ts          # Fair draw engine + single-slot re-roll + audit log builder
    │   ├── csv.ts             # RFC 4180 CSV parser & formula-safe UTF-8 BOM writer
    │   ├── zip.ts             # Dependency-free ZIP writer (STORE + CRC-32)
    │   ├── export.ts          # CSV, JSON, multi-video JSON, ZIP + summary.md generator
    │   ├── importer.ts        # CSV/JSON import + column auto-mapping
    │   ├── sample.ts          # Built-in synthetic sample dataset (no API key needed)
    │   ├── api.ts             # Optional backend API client
    │   └── *.test.ts          # Vitest unit tests (filters, picker, youtube)
    └── components/
        ├── KeyView.tsx        # Step 1: BYOK setup guide, key test, storage & quota
        ├── VideosView.tsx     # Step 2: Video/Short input, preview cards, fetch controls
        ├── ImportDialog.tsx   # CSV/JSON file import modal with column mapper
        ├── AnalyzeView.tsx    # Step 3: KPIs, filters, brush chart, keywords, table
        ├── DrawView.tsx       # Step 4: Animated draw stage, winner cards, re-roll, audit log
        ├── ExportView.tsx     # Step 5: Column picker, scopes, CSV/JSON/ZIP downloads
        ├── Auth0Bridge.tsx    # Optional @auth0/auth0-react provider & store sync
        ├── AccountPanel.tsx   # Sign-in modal, saved projects, synced history, Delete my data
        ├── Header.tsx         # Nav bar, quota meter popover, key badge, theme toggle
        ├── Footer.tsx         # YouTube attribution, privacy modal, Clear loaded data
        ├── ErrorBoundary.tsx  # Redacted crash screen
        ├── Toasts.tsx         # Notification toasts
        └── ui.tsx             # Reusable UI primitives (Button, Card, Modal, Toggle, etc.)
```

---

## 3. Core Flows & Entry Model

### Entry Model (`src/types.ts`)
Every fetched, imported, or sample comment/reply is normalized to:
`id`, `videoId`, `type` (`comment | reply`), `authorName`, `authorChannelId`, `text`, `publishedAt`, `likeCount`, `replyCount`, `parentId`, `commentUrl`.

### Filter Pipeline (`src/lib/filters.ts`)
Applied in deterministic order with a live **X of Y eligible** counter:
1. Video scope (`videoIds`)
2. Manual bulk exclusions (`excludedIds`)
3. Top-level comments only (`topLevelOnly`)
4. Minimum likes (`minLikes`)
5. Exclude video owner (`excludeOwner`)
6. Time window (`first10m`, `first1h`, `last24h`, `last7d`, or `custom` via inputs or chart brush)
7. Include keywords (`any` / `all`, `exactWord`, `caseInsensitive`)
8. Exclude keywords
9. Must comment on ALL selected videos (`mustCommentOnAll`)
10. One entry per channel (`onePerChannel`, keeps earliest)

### Fair Draw & Audit Verification (`src/lib/picker.ts`, `src/lib/random.ts`)
- Eligible entries are sorted ascending by `id` (UTF-16 code unit order) and hashed with **SHA-256** (`\n`-joined).
- Each slot draws a `uint32` from `crypto.getRandomValues` using **rejection sampling** (values `>= 2^32 - (2^32 mod n)` are discarded to eliminate modulo bias).
- Re-rolling a slot records the replaced winner in `audit.rerolls` and permanently removes them from the remaining pool for that draw.
- Export the audit log as JSON to let anyone independently verify the pool hash and random indexes.

---

## 4. Optional Authentication

Guests can use every core feature without signing in. Two optional identity-only providers are supported:

### Option A: Auth0 SPA (Client-Side)
1. Create a **Single Page Web Application** in [manage.auth0.com](https://manage.auth0.com/).
2. Add `http://localhost:5173` (and your production URL) to **Allowed Callback URLs**, **Allowed Logout URLs**, and **Allowed Web Origins**.
3. Create `.env` in the project root:
   ```env
   VITE_AUTH0_DOMAIN=your-tenant.auth0.com
   VITE_AUTH0_CLIENT_ID=your-client-id
   ```

### Option B: Google OAuth via Cloudflare Pages Functions
1. Create an OAuth 2.0 Web Client in Google Cloud Console with redirect URI `https://<your-domain>/api/auth/callback` (scopes: `openid email profile`).
2. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SECRET` in `.dev.vars` (local) or Cloudflare Pages Secrets (production).
3. Bind a Cloudflare KV namespace named `YCP_DATA` in `wrangler.toml`.

---

## 5. Commands & Deployment

| Command | Description |
|---|---|
| `run.bat` | Windows one-click: installs deps if needed and starts dev server |
| `npm run dev` | Start Vite dev server (`http://localhost:5173`) |
| `npm test` | Run Vitest unit tests (`filters`, `picker`, `youtube`) |
| `npm run typecheck` | Typecheck both frontend (`tsconfig.json`) and `functions/` |
| `npm run build` | Production build to `dist/` (injects strict CSP) |
| `npm run pages:deploy` | Build and deploy to Cloudflare Pages via Wrangler |
