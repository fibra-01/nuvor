# NUVOR

NUVOR is an evidence-based cybersecurity analysis console built with React, Vite, TypeScript and an Express API. It brings together several defensive analysis tools:

- **LinkGuard** — local heuristic checks for suspicious URL structure and warning signs.
- **MessageGuard** — pattern-based analysis of suspicious messages, including urgency, impersonation, secrecy and credential requests.
- **Domain Intel** — DNS record lookup and URL/domain structure inspection.
- **Community Reports** — submit and review reports through the Express API.
- **Scan History and Dashboard** — browser-local scan history, risk breakdowns and activity summaries.
- **AI explanations** — optional Nebius-powered explanations, disabled unless explicitly configured.

The app is intentionally evidence-first. A heuristic result is not a confirmed malicious/benign verdict, DNS is not reputation data, and the current project does not have an external threat-intelligence feed connected. Dashboard counts are local to the current browser; they are not global platform statistics.

## Requirements

- Node.js **22.14 or newer**
- npm

## Quick start

```sh
npm ci
cp .env.example .env
# Edit .env for your local setup. Never commit .env or real API keys.
npm run dev:all
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000`
- Vite proxies `/api` to the API during development.

You can also run the services separately:

```sh
npm run dev          # frontend only
npm run dev:server   # API only, with watch mode
```

## Configuration

Copy `.env.example` to `.env` and adjust values as needed. Only `VITE_*` variables are exposed to the browser; server secrets stay in the backend process.

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | empty (same-origin `/api`) | Optional API origin/base URL for the frontend, e.g. `https://api.example.com`. |
| `PORT` | `4000` | Express API port. |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Comma-separated list of allowed browser origins for CORS. Required explicitly when `NODE_ENV=production`. |
| `TRUST_PROXY` | `false` | Set to the number of trusted reverse-proxy hops (for example `1`) so rate limiting sees client IPs correctly. |
| `AI_EXPLANATION_ENABLED` | `false` | Opt-in switch for paid AI explanations. Requires `NEBIUS_API_KEY`. |
| `NEBIUS_API_KEY` | empty | Server-side key for the AI explanation provider. Never place it in a `VITE_*` variable. |
| `NEBIUS_MODEL` | `deepseek-ai/DeepSeek-R1-0528` | Model name used when AI explanations are enabled. |
| `NEBIUS_TIMEOUT_MS` | `30000` | Upstream AI request timeout in milliseconds. |
| `AI_MAX_OUTPUT_TOKENS` | `400` | Maximum output tokens per AI explanation. |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Shared window for per-IP rate limits (15 minutes). |
| `HEALTH_RATE_LIMIT_MAX` | `300` | Requests per window for `/api/health`. |
| `SCAN_RATE_LIMIT_MAX` | `60` | Requests per window for `/api/scan`. |
| `EXPLAIN_RATE_LIMIT_MAX` | `10` | Requests per window for `/api/explain`. |

Environment validation runs at API startup using Zod. Invalid or unsafe configuration stops the server with field-level errors; secret values are never printed.

### Paid AI safety

AI explanations are **disabled by default**. To enable them, set `AI_EXPLANATION_ENABLED=true` and provide `NEBIUS_API_KEY` in the server environment. The endpoint also enforces its own rate-limit bucket, a bounded input schema, an upstream timeout, and `max_tokens` output cap. Do not enable it without reviewing these controls and your provider budget.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start Vite dev server. |
| `npm run dev:server` | Start Express API with `tsx watch`. |
| `npm run dev:all` | Start frontend and API together. |
| `npm run typecheck` | Typecheck frontend, server and tests. |
| `npm test` | Run automated backend and API-client tests with Node's test runner. |
| `npm run build:client` | Typecheck and build the frontend into `dist/`. |
| `npm run build:server` | Compile the Express API into `dist-server/`. |
| `npm run build` | Build server and client. |
| `npm start` | Run the compiled API from `dist-server/index.js`. |
| `npm run preview` | Preview the built frontend. |

## API endpoints

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/health` | Health metadata. Own rate-limit bucket. |
| `POST` | `/api/scan` | Accepts `{ "url": "https://example.com" }`; returns local heuristic indicators. |
| `POST` | `/api/explain` | Accepts scan evidence; returns 503 unless AI explanations are explicitly enabled. |

All API errors return JSON. Unknown `/api/*` routes return JSON `404`, malformed JSON returns JSON `400`, oversized bodies return JSON `413`, and rate limits return JSON `429`.

## Project structure

```text
index.html                 OpenApps-bound HTML metadata and NUVOR title
public/favicon.svg         NUVOR shield favicon
src/
  pages/home.tsx           LinkGuard scanner screen
  lib/api-client.ts        Reusable frontend API client and error mapping
  lib/bounded.ts           OpenApps/Bounded SDK wrapper (preserve)
  lib/url-analyzer.ts      Unused analyzer copy (kept pending P1 consolidation)
  components/              App shell, auth button, shadcn/ui primitives
  hooks/                   OpenApps auth and live-data hooks
server/src/
  index.ts                 Server bootstrap, graceful shutdown
  app.ts                   Express app factory and routes/middleware
  config.ts                Zod environment validation
  scan.ts                  URL validation and heuristics
  explain.ts               Opt-in AI explanation provider adapter
tests/                     Automated backend and API-client tests
policy.json                OpenApps data rules and boundaries
openapps.json              OpenApps deployment/build config
```

## Testing and verification

```sh
npm run typecheck
npm test
npm run build
```

Tests cover environment validation, URL validation and scan output, JSON API errors, body limits, CORS, body/rate-limit behavior, separate health/scan/explain limits, AI opt-in/cost caps and frontend API-client error handling.

## OpenApps compatibility and deployment notes

- Preserve `openapps.json`, `policy.json` required blocks (including `oapp`, `boundaries`, `auth`, `constants`, `build`), and the `bounded-app-id` meta tag in `index.html`.
- `openapps.json` expects the frontend build output in `dist/`; `npm run build` still produces it, and additionally compiles the API to `dist-server/` (gitignored).
- For a same-origin deployment, route `/api` to the Express service and serve `dist/` for static routes (SPA fallback to `index.html`). The current Vercel project is configured as a Vite frontend deployment; it does not automatically host this Express API. Until a separate API host or serverless API adapter is configured, API-backed pages can report the API as unavailable.
- For a separate API host, set `VITE_API_BASE_URL` at frontend build time and set `FRONTEND_ORIGIN` to the frontend origin(s) on the API host.
- The JSON report store is suitable for a persistent Node server, not ephemeral serverless filesystems. Move report persistence to a managed database before hosting the API on serverless functions.
- Do not populate dashboard totals with synthetic or guessed figures. If a demonstration mode is added, label every sample record and chart as demo data.
- Set `TRUST_PROXY` to the correct hop count when behind a reverse proxy so rate limiting is accurate.
- Do not expose `NEBIUS_API_KEY` or any non-`VITE_` variable to the browser. Do not deploy to a hosting provider without approval.

## Design

See `DESIGN.md` for the design tokens and NUVOR identity decisions, and `OPENAPPS.md` for the OpenApps working agreement. Fonts, images and icons are bundled with the app; do not load assets from a CDN.
