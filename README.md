# FreeVault

**Discover more. Pay less. Use open source.**

FreeVault is a beginner-friendly catalog of genuinely free and open-source software. Every published app has an open-source license that passes a deterministic policy check, a working source repository, and an official download or website link. Listings are written in plain English and never hide the trade-offs.

The MVP ships with 32 curated applications across 8 categories, a full discovery-and-review pipeline, protected admin APIs, scheduled monitoring, and a responsive dark interface.

---

## Highlights

- **Curated, not scraped blindly.** 32 real applications, 8 categories, 6 platforms, and 11 licenses are seeded on first start.
- **Deterministic verification.** A license allowlist and repository-evidence policy decide what can be published. AI is never part of an approval decision, and uncertain projects stay unpublished.
- **Beginner-first detail pages.** Plain-language summaries, features, limitations, install notes, license explanations, release history, and official links.
- **Discovery with quarantine.** GitHub discovery normalizes license identifiers, checks repository evidence, detects duplicates, and records every decision in an audit log.
- **Monitoring that does not overclaim.** Release refreshes, project-health classification, and official-link checks run in the background. Link-check failures are recorded but never erase official URLs.
- **Protected operations.** Administrative endpoints require a bearer token; the token is entered at runtime and never bundled into the frontend.
- **Accessible dark design.** Near-black surfaces, emerald accents, keyboard-visible focus states, reduced-motion support, and responsive layouts from 320 px up.

> Safety rule: FreeVault never downloads or executes project binaries, and no automated system is allowed to publish a project on its own judgment. The eligibility policy is code, not a model.

---

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, React Router 7, lucide-react, custom CSS |
| Backend | Python, FastAPI, SQLAlchemy 2.x, Pydantic Settings, HTTPX |
| Database | SQLite with foreign keys + WAL (MVP); portable SQLAlchemy models |
| Jobs | APScheduler (AsyncIOScheduler, UTC) |
| Tests | pytest + FastAPI TestClient; Vitest + Testing Library + jsdom |

API responses use `snake_case` fields. Interactive documentation is available at `/docs` while the backend is running.

---

## Quick start

### Prerequisites

- Python 3.11+ (verified with Python 3.14)
- Node.js 20+ and npm (verified with Node.js 26)
- Windows PowerShell commands are shown below; the equivalent POSIX commands work too.

### 1. Backend

From the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item .env.example .env
```

Start the API and seed the catalog:

```powershell
cd backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

The first startup creates `backend/freevault.db` and seeds the curated catalog. Re-running is idempotent. Check it at <http://127.0.0.1:8000/api/health> and <http://127.0.0.1:8000/docs>.

### 2. Frontend development server

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` requests to `127.0.0.1:8000`.

### 3. Single-server production build

```powershell
cd frontend
npm run build
cd ..\backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

FastAPI serves the built SPA from `frontend/dist`, including client-side route fallback. Open <http://127.0.0.1:8000>.

### 4. Share it temporarily over HTTPS

With the backend running, a Cloudflare quick tunnel exposes it to the internet without opening router ports:

```powershell
winget install --id Cloudflare.cloudflared
cloudflared tunnel --url http://127.0.0.1:8000
```

Cloudflared prints a public `https://…trycloudflare.com` URL. Keep the backend and tunnel processes running.

Before sharing:

- Use a strong `ADMIN_API_TOKEN` (the generated `.env` in this workspace already has one).
- Treat the admin token like a password; anyone with it can operate the console.
- Quick tunnel URLs are temporary and change when `cloudflared` restarts. For a stable domain, configure a named Cloudflare Tunnel or deploy to a hosting provider.
- The tunnel is only reachable while this computer is awake and the backend is running.

---

## Configuration

Copy `.env.example` to `.env` and adjust values. The file is ignored by git; never commit a real admin token or GitHub token.

| Variable | Default | Purpose |
| --- | --- | --- |
| `ENVIRONMENT` | `development` | Set to `production` to enable production startup guards |
| `DEBUG` | `false` | Verbose logging |
| `DATABASE_URL` | `sqlite:///./freevault.db` | SQLAlchemy database URL, resolved from the backend working directory |
| `ADMIN_API_TOKEN` | `freevault-local-admin` | Shared bearer token for `/api/admin/*` |
| `GITHUB_TOKEN` | empty | Optional; raises GitHub API limits from 60 to 5,000 requests/hour |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Added to the CORS allowlist |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated CORS origins |
| `ENABLE_SCHEDULER` | `true` | Starts background discovery and monitoring jobs |
| `SEED_DEMO_DATA` | `true` | Seeds the curated catalog when the database is empty |
| `RATE_LIMIT_ENABLED` | `true` | In-memory per-client rate limiting |

Important:

- The development token is for local use only. With `ENVIRONMENT=production`, startup refuses to run while `ADMIN_API_TOKEN` is still `freevault-local-admin`.
- A relative SQLite URL is resolved from the directory where Uvicorn starts. Start it from `backend` as shown above, or use an absolute path.
- The schema is PostgreSQL-portable, but the PostgreSQL driver is not included in the MVP install. Add `psycopg[binary]` and set a `postgresql+psycopg://` URL before deploying on PostgreSQL.
- Rate limiting is in-memory and per process. Use one worker or add a shared limiter before scaling out.

---

## Admin console

Open <http://localhost:5173/admin> (or `/admin` on the built app) and enter the token from `ADMIN_API_TOKEN`. The token is kept in `sessionStorage`, sent as `Authorization: Bearer <token>`, and cleared when the console is locked. It is never baked into the JavaScript bundle.

The console provides:

- Catalog, quarantine, release, and audit statistics
- Repository discovery by query
- Release refresh for tracked apps
- Health and official-link audits
- Quarantine review queue
- Discovery job history
- Audit log of license, eligibility, repository, health, and link checks

The same operations are available through protected endpoints:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/admin/discover` | Run GitHub discovery (optional `queries`, `per_query`) |
| `POST` | `/api/admin/refresh-releases` | Refresh releases (optional `slugs`, `limit`) |
| `POST` | `/api/admin/audit` | Run health and official-link checks |
| `GET` | `/api/admin/jobs` | Recent discovery jobs |
| `GET` | `/api/admin/quarantine` | Projects awaiting evidence |
| `GET` | `/api/admin/stats` | Catalog and operations summary |
| `GET` | `/api/admin/audit-logs` | Paginated audit events |

Example:

```powershell
$headers = @{ Authorization = "Bearer $env:ADMIN_API_TOKEN" }
Invoke-RestMethod "http://127.0.0.1:8000/api/admin/stats" -Headers $headers
```

---

## Verification policy

Publication is governed by deterministic code in `backend/app/services/verification.py`:

1. **Normalize the license.** GitHub's legacy identifiers map to canonical SPDX IDs (`GPL-3.0` → `GPL-3.0-only`).
2. **Apply the allowlist.** Only recognized OSI-approved SPDX licenses are eligible. Unknown, custom, missing, or conflicting evidence is quarantined.
3. **Check repository evidence.** The project must be public, active (not archived), not a fork awaiting review, have a meaningful description, a README, source evidence, platform evidence, and a usable download or website.
4. **Decide.** Proprietary or archived projects are rejected; incomplete or ambiguous projects are quarantined; a complete match may be published only by the deterministic policy.
5. **Audit.** Every decision and check is recorded with a timestamp and evidence note.

Duplicate detection prevents the same repository or normalized name from being published twice. Quarantined items are visible only in the admin console.

---

## Scheduled jobs

Jobs run in UTC only when `ENABLE_SCHEDULER=true`:

| Job | Schedule | Work |
| --- | --- | --- |
| Daily discovery | 03:15 UTC | GitHub discovery, verification, quarantine/publish |
| Release monitoring | Every 6 hours | Refresh latest releases for tracked apps |
| Health and link audit | 04:30 UTC | Classify project health and check official URLs |

Scheduled work is best-effort. Failures are logged and do not interrupt the API. Link checks can be blocked by bot protection; FreeVault keeps the original official URL and records the result rather than deleting a link.

---

## API overview

Public routes are read-only and only expose published applications.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service, database, and catalog status |
| `GET` | `/api` | API identity and docs link |
| `GET` | `/api/apps` | Paginated catalog with filters and sorting |
| `GET` | `/api/apps/search` | Ranked search across names, descriptions, tags, categories, and alternatives |
| `GET` | `/api/apps/featured` | Curated homepage picks |
| `GET` | `/api/apps/recent` | Recently discovered apps |
| `GET` | `/api/apps/updated` | Recently refreshed apps |
| `GET` | `/api/apps/{slug}` | Full detail: releases, license evidence, similar apps |
| `GET` | `/api/apps/{slug}/releases` | Release history |
| `GET` | `/api/apps/{slug}/alternatives` | Similar open-source apps |
| `GET` | `/api/categories` | Categories with application counts |
| `GET` | `/api/categories/{slug}` | Category detail and apps |
| `GET` | `/api/licenses` | License catalog and policy notes |
| `GET` | `/api/platforms` | Supported platforms |
| `GET` | `/api/filters` | All filter options for the catalog UI |

Catalog query parameters: `q`, `category`, `platform`, `license`, `software_type`, `health`, `sort`, `page`, `page_size`.

---

## Tests

Backend (26 tests):

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest -q
```

Frontend (15 tests):

```powershell
cd frontend
npm test
```

The backend suite covers the license allowlist, quarantine/rejection rules, catalog filtering and pagination, search, category counts, featured/recent data, detail payloads, and admin authentication. Frontend tests cover formatting and URL safety, app cards and status badges, search behavior, catalog filtering, and the Explore route.

Run a production build as a final check:

```powershell
cd frontend
npm run build
```

---

## Project layout

```text
backend/
  app/
    routers/          Public catalog + protected admin APIs
    services/         Verification, discovery, search, releases, health, link checks
    workers/          APScheduler jobs
    main.py           FastAPI app, security middleware, SPA serving
    models.py         SQLAlchemy schema
    seed_data.py      Curated 32-app catalog
    seed.py           Idempotent seeding
  tests/              Pytest suite
frontend/
  src/
    components/       Shared UI
    pages/            Home, Explore, detail, categories, alternatives, recent, admin, legal
    services/         API client
    test/             Vitest + Testing Library suite
    styles.css        Dark emerald design system
  dist/               Production build output (generated)
.env.example          Safe local defaults
```

---

## Production notes

- Set a long random `ADMIN_API_TOKEN`, `ENVIRONMENT=production`, and a PostgreSQL `DATABASE_URL`.
- Terminate TLS at a reverse proxy and serve the built frontend from FastAPI or a static host with SPA fallback.
- Keep `.env`, database files, and logs out of version control (see `.gitignore`).
- Review the quarantine queue and audit log regularly. Discovery is intentionally conservative; a missing publication is preferable to an unverified one.
- The admin API uses one shared bearer token in this MVP. Add per-user accounts, scoped tokens, and token rotation before multi-operator use.

## Catalog freshness

Seed metadata reflects the curated snapshot (December 2026), including release versions and dates from official project sources. Run release refresh and health audits after deployment, and always verify downloads on the official project site before installing.
