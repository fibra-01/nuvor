# NUVOR

**Navigate the internet safely.**

NUVOR is a defensive cybersecurity awareness platform built with React, TypeScript, Vite and an Express API. It brings together URL analysis (LinkGuard), scam-message analysis (MessageGuard), DNS/domain inspection, community reporting, local scan history, a transparent threat-coverage dashboard and optional AI explanations.

The application includes a complete multi-page experience. Detection is evidence-based and deliberately transparent: heuristic findings are not verified reputation verdicts, submitted links are not opened, and external reputation feeds or other providers are shown as unavailable until genuinely connected. The existing OpenApps authentication/data integration is preserved.

## Requirements

- Node.js **22.14 or newer**
- npm

## Quick start

```sh
npm install
cp .env.example .env
# Edit .env for your local setup. Never commit .env or real API keys.
npm run dev:all
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:4000`
- Vite proxies `/api` to the API during development.

You can also run the services separately:

```sh
npm run dev:web      # frontend only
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
| `ABUSEIPDB_API_KEY` | empty | Optional server-side key for public-IP reputation checks. NUVOR sends up to two resolved public IP addresses to AbuseIPDB, never the full submitted URL. The free individual plan has daily limits; check the provider's current terms. |
| `NEBIUS_MODEL` | `deepseek-ai/DeepSeek-V4.1-Flash-1017` | Model name used when AI explanations are enabled. |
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
index.html                 OpenApps metadata and application entry
public/                    Bundled static assets and favicon
src/
  pages/                   Dashboard, LinkGuard, MessageGuard, Domain Intel, Threat Monitor, Community, History, Settings
  components/              Shared application UI and accessible primitives
  hooks/                   Health, authentication and live-data hooks
  lib/                     API client, local stores, formatting and domain helpers
server/src/
  index.ts                 Server bootstrap and graceful shutdown
  app.ts                   Express app factory, middleware and API routes
  config.ts                Zod environment validation
  scan.ts                  URL parsing and heuristic indicators
  message.ts               Scam-message pattern analysis
  domain.ts                DNS and domain intelligence
  reports.ts               Community report validation and persistence
  reputation.ts            Optional public-IP reputation integration
  explain.ts               Opt-in AI explanation provider adapter
tests/                     Automated API, feature and regression tests
policy.json                OpenApps data rules and boundaries
openapps.json              OpenApps deployment/build configuration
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
- For a same-origin deployment, route `/api` to the Express service and serve `dist/` for static routes (SPA fallback to `index.html`).
- For a separate API host, set `VITE_API_BASE_URL` at frontend build time and set `FRONTEND_ORIGIN` to the frontend origin(s) on the API host.
- Set `TRUST_PROXY` to the correct hop count when behind a reverse proxy so rate limiting is accurate.
- Do not expose `NEBIUS_API_KEY` or any non-`VITE_` variable to the browser. Do not deploy to a hosting provider without approval.

## Design

See `DESIGN.md` for the design tokens and NUVOR identity decisions, and `OPENAPPS.md` for the OpenApps working agreement. Fonts, images and icons are bundled with the app; do not load assets from a CDN.


## Product capabilities

- **Security Dashboard:** summarizes local scan activity, risk categories and community report status.
- **LinkGuard:** analyzes URL structure and warning indicators without opening submitted links.
- **MessageGuard:** detects common scam patterns such as urgency, secrecy, impersonation, payment and credential requests; extracts full URLs, `www` links and bare domains while avoiding email-address false matches. Extracted links are analyzed locally and never opened.
- **Domain Intelligence:** parses URL/domain structure and queries A, AAAA, CNAME, MX, NS and TXT DNS records through the server resolver.
- **Threat Monitor:** displays high-risk entries from local history, community review status and actual detection-source availability. It is not a fabricated live global feed.
- **Community:** accepts suspicious URL reports, publishes limited moderated metadata and provides private owner access through browser-held ownership tokens.
- **Scan History:** filters, reopens and exports analyses stored in the current browser. Full message text is not stored.
- **Settings:** controls theme, reduced motion, excerpt visibility, local data and server-status visibility.
- **AI explanations:** optional Nebius Token Factory explanations; disabled by default and bounded by server-side limits.

## API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service and capability status; no secrets. |
| POST | `/api/scan` | URL heuristic scan; body: `{"url":"https://example.com"}`. |
| POST | `/api/message-scan` | Message pattern analysis; body: `{"text":"message text"}`. |
| POST | `/api/domain` | Domain structure and DNS lookup; body: `{"input":"example.com"}`. |
| GET | `/api/reports` | Public community reports; optional category filter. |
| POST | `/api/reports` | Submit a community report. |
| POST | `/api/reports/mine` | Retrieve private reports using ownership tokens. |
| POST | `/api/moderation/reports/:id` | Verify/reject a report when moderator authentication is configured. |
| POST | `/api/explain` | Optional AI explanation; unavailable unless explicitly enabled. |

## Security and privacy boundaries

- A low heuristic score does not prove a URL is safe.
- NUVOR does not browse to or fetch submitted URLs.
- DNS resolution is not a reputation verdict. WHOIS, TLS inspection and IP geolocation are not connected by default. AbuseIPDB IP reputation is optional and requires a server-side key.
- Message analysis is rule-based; full message text is not retained in browser history.
- Personal scan history and preferences are browser-local.
- Community public views expose limited metadata; ownership tokens are required for private report details.
- Nebius credentials and moderator secrets remain server-side. AI explanations are opt-in and may incur provider charges.
- Input validation, request-size limits, security headers, CORS controls and per-route rate limits are applied by the API.

## Deployment

Use Node.js 22.14 or newer.

**Current deployment constraints:** community reports use a local JSON file under `DATA_DIR`, so production needs a persistent writable volume and a single API writer. The default rate limiter uses in-memory per-process counters; it is not shared across multiple server instances and resets when the process restarts. Before horizontal scaling, move report persistence to a transactional shared database and configure a shared rate-limit store.

```sh
npm install --no-audit --no-fund
npm run build
NODE_ENV=production npm start
```

The production server can serve the built frontend from `dist/` and the API from the same origin. For a separate API host, set `VITE_API_BASE_URL` at frontend build time and configure `FRONTEND_ORIGIN` on the API server. Configure `TRUST_PROXY` only for the actual reverse-proxy topology.

OpenApps integration is intentionally preserved. Do not remove required blocks from `policy.json`, the `openapps.json` configuration or the `bounded-app-id` metadata in `index.html`.

## Quality checks

```sh
npm run typecheck
npm test
npm run build
```

GitHub Actions runs dependency installation, typechecking, automated tests and production builds on pushes and pull requests. Dependabot checks npm and GitHub Actions dependencies weekly. See [SECURITY.md](SECURITY.md) for vulnerability reporting and [CONTRIBUTING.md](CONTRIBUTING.md) for development standards.
