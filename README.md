# YouTube Comment Picker (BYOK)

A client-side web app that picks fair, verifiable random winners from the comments of YouTube videos and Shorts — with filtering, analytics, and CSV/JSON/ZIP export.

Every user supplies **their own** YouTube Data API v3 key (Bring Your Own Key). No shared `YOUTUBE_API_KEY` exists anywhere in the project, so hosting costs nothing on static platforms like Cloudflare Pages.

## Features
- **Bring Your Own Key (BYOK)**: Step-by-step setup guide, 1-unit `Test key` check, session-only (memory) or remembered (`localStorage`) storage with security warning, masked display, per-user quota meter (10,000 units/day, resets midnight Pacific Time), and friendly error messages.
- **Videos & Shorts**: Accepts `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, or bare 11-character IDs (multiple, one per line). Detects Shorts from URL or duration ≤ 3 minutes. Paginates `commentThreads.list` and fetches full replies via `comments.list` when a thread has > 5 replies. Includes CSV/JSON import with column mapping and a built-in sample dataset (no API key needed).
- **Live Filters**: Include/exclude keywords (match any/all, exact word, case-insensitive), time window presets (`First 10 Minutes`, `First Hour`, `Last 24 Hours`, `Last 7 Days`, custom), one entry per channel, minimum likes, top-level only, exclude video owner, and "must comment on ALL selected videos".
- **Fair Winner Picker**: `crypto.getRandomValues` with rejection sampling (never `Math.random`), winners + backup alternates, one prize per person, animated reveal with skip, single-slot re-roll (replaced winners kept in log), and a SHA-256 verifiable JSON audit log.
- **Analytics Dashboard**: KPI cards, comments-over-time chart with interactive brush, clickable top keywords & hashtags (stop words removed), and a sortable, searchable, paginated table with highlighted matches and bulk actions.
- **Export**: Remembered column picker, scopes (`all`, `filtered`, `selected`, `winners`), UTF-8 BOM CSV, JSON, and multi-video ZIP (per-video CSVs + `summary.md` + `audit-log.json`).
- **Optional Sign in with Google**: Identity-only (`openid email profile`, no YouTube scopes) via Cloudflare Pages Functions (`/functions`) for saved projects, draw history, and synced settings, with rate limiting and a "Delete my data" button. The API key is never synced.
- **Security & Terms**: Strict Content Security Policy (`public/_headers` + build-time meta), zero third-party scripts, YouTube attribution, no long-term storage of fetched comments, and a clear-data button.

## Local Development

```bash
npm install
npm run dev
```

Run tests and typecheck:

```bash
npm test
npm run typecheck
npm run build
```

## Deploying to Cloudflare Pages (Free Static Hosting)

1. Connect the repository to Cloudflare Pages with build command `npm run build` and output directory `dist`.
2. That's it — the full app works without any environment variables or backend.

### Optional: Enabling Sign in with Google
Only needed if you want saved projects, synced draw history, and synced settings:
1. Create an OAuth 2.0 Web Client in Google Cloud Console with authorized redirect URI `https://<your-domain>/api/auth/callback`.
2. Copy `.env.example` to `.dev.vars` (for local `npm run pages:dev`) or set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SECRET` as encrypted secrets in Cloudflare Pages.
3. Create a KV namespace (`npx wrangler kv namespace create YCP_DATA`) and bind it as `YCP_DATA` in `wrangler.toml` / Cloudflare Pages settings.
