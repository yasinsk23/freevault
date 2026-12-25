# FreeVault

**Discover more. Pay less. Use open source.**

**Live app: <https://freevault.pages.dev>**  
**Live API: <https://freevault-api.yasinshaiksk23.workers.dev>**

FreeVault is a beginner-friendly catalog of genuinely free and open-source software. Every published app has an open-source license that passes a deterministic policy check, a working source repository, and an official download or website link. Listings are written in plain English and never hide the trade-offs.

The seeded catalog ships with 395 curated applications across 11 categories, a full discovery-and-review pipeline, protected admin APIs, scheduled monitoring, and a responsive dark interface. Production runs entirely on Cloudflare: the frontend on Cloudflare Pages, the API on a Cloudflare Worker, and application data in Cloudflare D1.

---

## Highlights

- **Curated, not scraped blindly.** 395 curated applications, 11 categories, 6 platforms, and 17 allowlisted licenses are seeded into D1. Entries outside the license allowlist are kept as quarantined audit records and never published.
- **Deterministic verification.** A license allowlist and repository-evidence policy decide what can be published. AI is never part of an approval decision, and uncertain projects stay unpublished.
- **Beginner-first detail pages.** Plain-language summaries, features, limitations, install notes, license explanations, release history, and official links.
- **GitHub release guide.** When a download opens a GitHub release page, the download button opens a plain-English walkthrough of Releases, Assets, platform-specific file types, and the difference between app files and source code.
- **Discovery with quarantine.** GitHub discovery normalizes license identifiers, checks repository evidence, detects duplicates, and records every decision in an audit log.
- **Public suggestions.** Anyone can submit a GitHub repository at `/suggest`; eligible projects are verified and published immediately, and declined submissions show the exact reason.
- **App ratings and discussions.** Visitors can leave an anonymous rating with optional private feedback and a public, rate-limited comment. Ratings are stored in D1; comments are moderated from the admin console and hidden rather than deleted.
- **Monitoring that does not overclaim.** Release refreshes, project-health classification, and official-link checks run on Worker cron schedules. Link-check failures are recorded but never erase official URLs.
- **Protected operations.** Administrative endpoints require a bearer token supplied as a Worker secret; it is never bundled into the frontend.
- **Accessible dark design.** Near-black surfaces, burgundy accents, keyboard-visible focus states, reduced-motion support, and responsive layouts from 320 px up.

> Safety rule: FreeVault never downloads or executes project binaries, and no automated system is allowed to publish a project on its own judgment. The eligibility policy is code, not a model.

---

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, React Router 7, lucide-react, custom CSS, Cloudflare Pages |
| Production API | Cloudflare Worker (TypeScript, Hono) |
| Database | Cloudflare D1 (SQLite) |
| Jobs | Cloudflare Worker cron triggers (weekly verification orchestrator) |
| Offline/fallback data | Static catalog snapshots under `frontend/public/data` |
| Tests | Vitest + Workers pool (`worker/`), Vitest + Testing Library (`frontend/`), pytest (`backend/` reference) |

API responses use `snake_case` fields. The `backend/` directory retains the original FastAPI/SQLAlchemy implementation for local reference and its test suite, but production traffic is served by `worker/`.

---

## Architecture

- **Cloudflare Pages** serves the Vite SPA, security headers (`frontend/public/_headers`), SPA fallback (`_redirects`), the service worker, and static catalog snapshots.
- **Cloudflare Worker `freevault-api`** implements the public and admin REST APIs, the authenticated verification MCP endpoint, CORS/security middleware, rate limiting, installer verification, GitHub discovery, and scheduled jobs.
- **Cloudflare D1 `freevault-db`** stores the catalog, releases, installer assets, ratings, comments, suggestions, audit logs, discovery jobs, and rate-limit windows.
- The Pages build receives `VITE_API_URL=https://freevault-api.yasinshaiksk23.workers.dev` and calls the Worker directly. The static snapshot lets the homepage, category pages, catalog search, and app details paint before live API requests finish.
- The Tauri desktop/mobile shells call the same Worker URL.

---

## Quick start

### Prerequisites

- Node.js 20+ and npm (verified with Node.js 26)
- Python 3.11+ only for the optional FastAPI reference/scripts (verified with Python 3.14)
- Windows PowerShell commands are shown below; the equivalent POSIX commands work too.

### 1. Worker API locally

From the repository root:

```powershell
cd worker
npm install
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

The Worker listens on <http://127.0.0.1:8787>. Check it at <http://127.0.0.1:8787/api/health>. Local development uses a local D1 database under `worker/.wrangler/state` and accepts the documented local admin token `freevault-local-admin`. Production rejects that default and requires a real `ADMIN_API_TOKEN` secret.

### 2. Frontend development server

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api` requests to the local Worker at `127.0.0.1:8787`. To point the dev server at the FastAPI backend instead, set `VITE_DEV_API_TARGET=http://127.0.0.1:8000` before starting Vite.

### 3. Optional FastAPI reference backend

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item .env.example .env
cd backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

This creates/seeds `backend/freevault.db` and serves the original FastAPI API on <http://127.0.0.1:8000>. It is useful for parity checks against the Worker but is not part of the Cloudflare production deployment.

---

## Deploy to Cloudflare

### 1. Worker and D1

`worker/wrangler.jsonc` defines the `freevault-api` Worker, the `DB` binding to D1 database `freevault-db`, environment variables, and cron triggers. From `worker/`:

```powershell
npm install
npm run typecheck
npm test
npm run db:migrate:remote
npm run db:seed:remote
npx wrangler secret put ADMIN_API_TOKEN
npx wrangler secret put GITHUB_TOKEN
npm run deploy
```

Notes:

- `ADMIN_API_TOKEN` is required in production. Generate a long random value and store it only as a Worker secret.
- `GITHUB_TOKEN` is optional. It raises GitHub API limits and is required for automatic installer mirroring; use a token with `contents: write` on `INSTALLER_MIRROR_REPO`.
- `worker/seed/seed.sql` is generated from the curated catalog and uses `INSERT OR IGNORE`, so re-seeding is idempotent and preserves runtime changes. Configure D1 before seeding.
- The deployed Worker uses the default `workers.dev` hostname (`https://freevault-api.yasinshaiksk23.workers.dev`). If you deploy under a different account or change the Worker name, update `VITE_API_URL`, the CSP `connect-src` entries, and the Worker's allowed origins.

### 2. Frontend on Cloudflare Pages

Cloudflare Pages project settings:

- Repository: `yasinsk23/freevault`
- Production branch: `main` (deploy feature work from a branch as a preview first)
- Root directory: `frontend`
- Build command: `npm run build`
- Build output directory: `dist`
- Environment variable: `VITE_API_URL=https://freevault-api.yasinshaiksk23.workers.dev`

The project is connected to GitHub, so pushes to `main` trigger production builds automatically and other branches produce preview deployments. To start a production build manually from the CLI:

```powershell
cf.cmd pages deployments create freevault --branch main
```

The build ships `frontend/public/_redirects` for SPA route fallback and `frontend/public/_headers` for security headers, CSP, and asset caching. If you run the app on a custom domain, add that origin to the Worker's `ALLOWED_ORIGINS` and to the `connect-src` policy in `frontend/public/_headers` (and `frontend/src-tauri/tauri.conf.json` for desktop builds), then redeploy both sides.

### 3. Refresh the static catalog snapshot

Snapshots are generated from the live public API so they match production serializers:

```powershell
.\.venv\Scripts\python.exe backend\scripts\export_catalog_snapshot.py --api-url https://freevault-api.yasinshaiksk23.workers.dev
```

Commit the refreshed `frontend/public/data/catalogue.json` and `catalogue-summary.json` when the catalog changes, then redeploy Pages.

### 4. Desktop app (Tauri)

FreeVault also ships as a native desktop app. The Tauri shell bundles the Vite build and loads catalog data from the hosted Worker API, so browsing stays instant while releases, ratings, comments, and suggestions remain live.

**Download:** <https://github.com/yasinsk23/freevault/releases/tag/desktop-v1.0.3>

- Windows 10/11: `.exe` installer (recommended) or `.msi`
- macOS 12+: `.dmg` for Apple silicon or Intel
- Linux: `.AppImage`, `.deb`, or `.rpm` (WebKitGTK 4.1)

Builds are unsigned, so Windows SmartScreen and macOS Gatekeeper ask for confirmation on first launch.

```powershell
cd frontend
npm install
npm run app:dev        # native window with hot reload
npm run app:build      # installers in src-tauri/target/release/bundle
```

Desktop builds read `VITE_API_URL` from `frontend/.env.desktop` (currently the Cloudflare Worker). Change that file to point the app at another API host.

Requirements for local builds: Rust (<https://rustup.rs>) and the Microsoft C++ Build Tools on Windows, plus WebView2 (preinstalled on Windows 10/11). You do not need a toolchain to use the app, only to compile it.

Installers are also built in the cloud by the **Desktop app** GitHub Actions workflow: run it from the Actions tab, or push a `desktop-v*` tag to have it draft a release with Windows, macOS, and Linux installers. Links to GitHub and project websites open in the system browser; only catalog pages render inside the window. The Worker allows the Tauri origins (`http://tauri.localhost`, `https://tauri.localhost`, `tauri://localhost`) in addition to the browser origins.

### 5. Android app (Tauri)

The same Tauri shell builds for Android. Download the APK from <https://github.com/yasinsk23/freevault/releases/tag/android-v1.0.3> and sideload it (Android 7.0+, universal APK for arm64/armv7/x86).

```powershell
cd frontend
npm run tauri android init     # once: generates src-tauri/gen/android
npm run tauri android build -- --apk
```

Android builds need the Android SDK, NDK 27, JDK 17+, and the Rust Android targets; the **Android app** GitHub Actions workflow installs all of that, signs the APK, and uploads it. Release signing uses a keystore stored in the `ANDROID_KEY_BASE64`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` repository secrets. Push an `android-v*` tag to build and publish automatically.

### 6. Share the Worker temporarily over HTTPS (optional)

For local demos, a Cloudflare quick tunnel can expose a locally running Worker or FastAPI server without opening router ports:

```powershell
winget install --id Cloudflare.cloudflared
cloudflared tunnel --url http://127.0.0.1:8787
```

Cloudflared prints a temporary public `https://trycloudflare.com` URL. Keep the local server and tunnel processes running. Quick tunnel URLs change when `cloudflared` restarts.

Before sharing:

- Use a strong `ADMIN_API_TOKEN`.
- Treat the admin token like a password; anyone with it can operate the console.
- Add the tunnel origin to the Worker's `ALLOWED_ORIGINS` if the tunneled frontend needs to call the Worker with CORS.

---

## Worker configuration

Non-secret settings live in `worker/wrangler.jsonc`. Secrets are set with `wrangler secret put` and never committed.

| Variable | Default | Purpose |
| --- | --- | --- |
| `ENVIRONMENT` | `production` in Wrangler | Set to `production` to require a non-default `ADMIN_API_TOKEN` |
| `ADMIN_API_TOKEN` | secret | Shared bearer token for `/api/admin/*`; required in production |
| `GITHUB_TOKEN` | secret, optional | Raises GitHub API limits and authorizes installer mirroring |
| `FRONTEND_ORIGIN` | `https://freevault.pages.dev` | Frontend origin added to the CORS allowlist |
| `ALLOWED_ORIGINS` | localhost + Pages origins | Comma-separated allowed CORS origins |
| `ALLOWED_ORIGIN_REGEX` | Pages previews regex | Regex matching `https://*.freevault.pages.dev` preview origins |
| `GITHUB_API_URL` | `https://api.github.com` | GitHub REST API base URL |
| `GITHUB_UPLOADS_URL` | `https://uploads.github.com` | GitHub release upload base URL |
| `INSTALLER_STORAGE_BACKEND` | `github` | Installer mirror storage backend |
| `INSTALLER_MIRROR_REPO` | `yasinsk23/freevault` | Repository holding mirrored installer releases |
| `INSTALLER_MAX_DOWNLOAD_BYTES` | `94371840` | Size cap for mirror downloads |
| `INSTALLER_DOWNLOAD_TIMEOUT_SECONDS` | `300` | Mirror download timeout |
| `INSTALLER_VERIFICATION_TTL_HOURS` | `168` | Age before a mirror is re-verified before redirecting |
| `RATE_LIMIT_ENABLED` | `true` | Enables D1-backed per-client rate limiting |
| `SCHEDULER_ENABLED` | `true` | Enables cron-triggered jobs |
| `SCHEDULER_DISCOVERY_PER_QUERY` | `5` | Discovery results per query in the cron job |
| `SCHEDULER_RELEASE_LIMIT` | `40` | Apps refreshed per release cron run |
| `SCHEDULER_HEALTH_LIMIT` | `20` | Apps audited per health cron run |

Important:

- With `ENVIRONMENT=production`, the Worker refuses admin requests when `ADMIN_API_TOKEN` is unset or equals the documented local token. It returns `503` rather than running with a public default.
- Rate-limit windows are stored in D1 (`rate_limits` table), so limits apply across all Worker isolates. Public API requests allow 180/minute per IP, admin requests 12/minute, ratings 20/10 minutes, comments 5/10 minutes, and suggestions 5/hour.
- `backend/.env.example` documents the equivalent settings for the FastAPI reference backend.

---

## Admin console

Open <https://freevault.pages.dev/admin> (or `<http://localhost:5173/admin>` locally) and enter the token from `ADMIN_API_TOKEN`. The token is kept in `sessionStorage`, sent as `Authorization: Bearer <token>`, and cleared when the console is locked. It is never baked into the JavaScript bundle.

The console provides:

- Catalog, quarantine, release, and audit statistics
- Repository discovery by query
- Release refresh for tracked apps
- Health and official-link audits
- Quarantine review queue
- Discovery job history
- Audit log of license, eligibility, repository, health, and link checks
- Installer asset management and verification
- Comment moderation

The same operations are available through protected endpoints:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/admin/discover` | Run GitHub discovery (optional `categories`, `queries`, `per_query`, `page`) |
| `POST` | `/api/admin/refresh-releases` | Refresh releases (optional `slugs`, `limit`) |
| `POST` | `/api/admin/audit` | Run health and official-link checks |
| `GET` | `/api/admin/jobs` | Recent discovery jobs |
| `GET` | `/api/admin/quarantine` | Projects awaiting evidence |
| `GET` | `/api/admin/stats` | Catalog and operations summary |
| `GET` | `/api/admin/audit-logs` | Paginated audit events |
| `GET` | `/api/admin/suggestions` | Suggestion receipts |
| `GET` | `/api/admin/comments` | Comments for moderation (`visibility=all\|visible\|hidden`) |
| `POST` | `/api/admin/comments/{id}/moderate` | Hide or restore a comment |
| `GET` | `/api/admin/installers` | List installer records (`application_id`, `status` filters) |
| `POST` | `/api/admin/installers` | Register a build (upserts on platform + architecture + version) |
| `PATCH` | `/api/admin/installers/{id}` | Record digest, mirror URL, approval, and status |
| `POST` | `/api/admin/installers/{id}/verify` | Force a fresh size and SHA-256 check of the mirror |
| `DELETE` | `/api/admin/installers/{id}` | Remove a record |
| `POST` | `/api/admin/installers/discover` | Discover, download, verify, and mirror an installer |

Example:

```powershell
$headers = @{ Authorization = "Bearer $env:ADMIN_API_TOKEN" }
Invoke-RestMethod "https://freevault-api.yasinshaiksk23.workers.dev/api/admin/stats" -Headers $headers
```

---

## Verification policy

Publication is governed by deterministic code in `worker/src/lib/verification.ts` (and mirrored in `backend/app/services/verification.py`):

1. **Normalize the license.** GitHub's legacy identifiers map to canonical SPDX IDs (`GPL-3.0` -> `GPL-3.0-only`).
2. **Apply the allowlist.** Only recognized OSI-approved SPDX licenses are eligible. Unknown, custom, missing, or conflicting evidence is quarantined.
3. **Check repository evidence.** The project must be public, active (not archived), not a fork awaiting review, have a meaningful description, a README, source evidence, platform evidence, and a usable download or website.
4. **Decide.** Proprietary or archived projects are rejected; incomplete or ambiguous projects are quarantined; a complete match may be published only by the deterministic policy.
5. **Audit.** Every decision and check is recorded with a timestamp and evidence note.

Duplicate detection prevents the same repository or normalized name from being published twice. Quarantined items are visible only in the admin console.

### Public suggestions

The `/suggest` page accepts `owner/repo` or a full github.com URL without an account. The Worker fetches public GitHub metadata plus the README and latest release assets, then applies the same policy with two extra gates: **at least 200 stars** and **activity within the last 12 months**. Eligible repositories are published immediately; everything else is recorded in D1 with a plain-language reason. Submissions are limited to five per hour per IP address, and receipts are available at `/api/suggestions/{id}`.

Set `GITHUB_TOKEN` as a Worker secret to raise the GitHub API limit for suggestions (60 to 5,000 requests per hour).

### App ratings and comments

Every published app page accepts a 1-5 star rating with optional private feedback. Ratings are keyed by app and anonymous browser-generated `client_id`, so a visitor can update their rating without creating an account. Feedback stays out of public listings and is visible only in the admin console.

Each published app also has a public discussion thread. Visitors can post with an optional display name; the server trims the text, caps it at 1,200 characters, limits links, and allows five posts per IP every ten minutes. The admin console has a **Comments** tab to hide or restore any comment. Hidden comments stay in D1 for moderation history and disappear from the public page immediately. Comment IP addresses are stored only as a salted hash. Both ratings and comments persist in D1 across Worker deploys.

---

## Scheduled jobs

Worker cron triggers run in UTC when `SCHEDULER_ENABLED=true`:

| Job | Cron | Schedule | Work |
| --- | --- | --- | --- |
| Daily discovery | `15 3 * * *` | 03:15 UTC | Search all 11 website sections on GitHub, verify, and publish/quarantine new apps |
| Weekly verification start | `0 3 * * SUN` | Sundays 03:00 UTC | Snapshot all published apps into a verification/update run |
| Weekly verification tick | `2-59/5 * * * *` | Every 5 minutes | Advance the active run by one safe batch; start a catch-up run if none started in 7 days |

Daily discovery maps a saved GitHub search to every website section (including Books & Reading, Games & Play, and Creative Experiments), alternates between configured search variants, and rotates through result pages so it does not repeatedly read the same top-starred repositories. Each run checks at most 18 new repositories (2 results per section by default) and stops cleanly if the budget is reached; the next run resumes from the same page. Eligible apps are published into their matching section automatically after deterministic license, repository, and platform checks. Uncertain or ineligible projects are stored as quarantined or rejected and stay hidden from public listings.

Each weekly run refreshes releases for every published app, then audits repository health, license evidence, and official links. It runs in safe per-invocation batches and completes automatically without manual steps. Quarantined or rejected listings stay hidden until manual review; the run never restores them automatically.

Scheduled work is best-effort. Failures are logged to audit/job records and do not interrupt the API. Link checks can be blocked by bot protection; FreeVault keeps the original official URL and records the result rather than deleting a link.

Cloudflare's free plan allows 50 subrequests per Worker invocation, and a GitHub or website request can consume more than one. To stay inside that budget, a release refresh processes at most 40 apps and a health-and-link audit processes at most 20 apps per invocation; larger `limit` values are clamped and callers should repeat the request to cover the catalog. If an invocation does run out of subrequests, the audit records a skipped check and leaves the last known link status untouched rather than marking the website unreachable.

---

## Verification MCP

The Worker exposes a stateless Streamable HTTP MCP server at:

`https://freevault-api.yasinshaiksk23.workers.dev/mcp`

Authenticate every request with `Authorization: Bearer <ADMIN_API_TOKEN>`. The endpoint is protected by the same administrator token as the admin API and is rate limited separately. Browser origins are restricted to the FreeVault Pages origin and localhost; origin-less MCP clients work normally.

Available tools:

| Tool | Purpose |
| --- | --- |
| `get_catalog_status` | Catalog counts, official-link status, and latest weekly verification run |
| `get_application` | Inspect any app by slug, including quarantined/rejected listings |
| `list_review_queue` | List quarantined/rejected apps awaiting manual review |
| `get_recent_audit_logs` | Recent verification audit entries |
| `start_weekly_verification` | Queue a full run over all published apps (or return the active run) |
| `get_verification_run` | Read progress and counters for a run |
| `advance_verification_run` | Process one safe batch immediately; the 5-minute cron normally does this automatically |
| `refresh_release_batch` | Run one release refresh batch (max 40 apps) |
| `audit_health_batch` | Run one health/link audit batch (max 20 with links, 40 without) |
| `get_discovery_status` | Discovery coverage for every website section, saved query pages, and recent jobs |
| `discover_apps` | Search GitHub now for one or all sections, verify results, and add eligible apps (safe batch, rotates pages) |

Example MCP client configuration (the client must support sending an `Authorization` header):

```json
{
  "mcpServers": {
    "freevault": {
      "type": "http",
      "url": "https://freevault-api.yasinshaiksk23.workers.dev/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_ADMIN_API_TOKEN"
      }
    }
  }
}
```

The MCP endpoint is for inspection and on-demand control; the daily discovery cron and weekly verification cron run automatically even if no MCP client is connected.

---

## API overview

Public catalog routes are read-only and only expose published applications. Public write endpoints are suggestion submission, ratings, and comments.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service, database, and catalog status |
| `GET` | `/api` | API identity and docs link |
| `GET` | `/api/apps` | Paginated catalog with filters and sorting |
| `GET` | `/api/apps/search` | Ranked search across names, descriptions, tags, categories, and alternatives |
| `GET` | `/api/apps/featured` | Curated homepage picks |
| `GET` | `/api/apps/recent` | Recently discovered apps |
| `GET` | `/api/apps/updated` | Recently refreshed apps |
| `GET` | `/api/apps/{slug}` | Full detail: releases, license evidence, trust labels, similar apps |
| `GET` | `/api/apps/{slug}/releases` | Release history |
| `GET` | `/api/apps/{slug}/alternatives` | Similar open-source apps |
| `GET` | `/api/apps/{slug}/installers` | Approved, mirrored installers for an app |
| `GET` | `/api/installers/{id}/download` | Stable redirect to a verified installer |
| `GET` | `/api/categories` | Categories with application counts and `top_apps` |
| `GET` | `/api/categories/{slug}` | Category detail and apps |
| `GET` | `/api/licenses` | License catalog and policy notes |
| `GET` | `/api/platforms` | Supported platforms |
| `GET` | `/api/filters` | All filter options for the catalog UI |
| `GET` | `/api/releases` | Paginated, filterable release feed |
| `GET` | `/api/alternatives` | Alternative groups derived from tags |
| `GET` | `/api/compare` | Compare 2-4 apps by slug |
| `POST` | `/api/suggestions` | Submit a GitHub repository for automatic verification and publishing |
| `GET` | `/api/suggestions/{id}` | Suggestion receipt |
| `GET` | `/api/apps/{slug}/ratings` | Rating summary (optional `client_id` for your rating) |
| `POST` | `/api/apps/{slug}/ratings` | Create or update an anonymous rating |
| `GET` | `/api/apps/{slug}/comments` | Visible comments for a published app |
| `POST` | `/api/apps/{slug}/comments` | Post a comment (rate limited) |

Catalog query parameters: `q`, `category`, `platform`, `license`, `software_type`, `health`, `sort`, `page`, `page_size`.

`/api/categories` includes up to five `top_apps` per category derived from real catalog data: rated apps first, then featured apps and stars. `/api/categories/{slug}` does not include `top_apps`.

### Installer assets

FreeVault only serves a mirrored installer when all of these hold: the project license is on the redistribution allowlist, an administrator approved redistribution, an HTTPS mirror URL and a SHA-256 digest are recorded, and the asset status is `available`. Anything else remains a link to the publisher's official download. The public API never exposes raw mirror URLs; clients use the stable `/api/installers/{id}/download` redirect so the storage backend (GitHub Releases today, object storage later) can change without frontend changes.

Apps whose publisher ships installers directly also get a **direct download** link when FreeVault cannot or should not mirror the build. `backend/app/direct_downloads.json` is generated with `scripts/build_direct_downloads.py` and copied into `worker/src/data/direct_downloads.json` (`npm run data:sync` from `worker/`). Most entries come from GitHub release metadata: native installers are preferred, platform-specific archives are the fallback, and preview-channel files are ignored. Projects that publish through their own CDN (Mozilla, GIMP, KDE, Blender, Signal, Element, Jami, Jellyfin, Kiwix, SumatraPDF, Wireshark, and others) are resolved from their official download endpoints or directory listings, and Android apps distributed through F-Droid are linked to the suggested F-Droid build with `source: "F-Droid"`. Applications without a native installer or official file link receive a clearly labelled official source archive (`platform: "source"`, `artifact: "source"`) from their GitHub tag or default branch, or from the publisher's own source server; the interface labels these as source code rather than platform installers. Every candidate is HEAD-checked before it is written, so dead links are dropped. The Worker re-validates every URL (HTTPS plus a platform-appropriate extension) before the app detail response exposes it as `direct_downloads`. These links point at the publisher's own release asset, so no redistribution approval is involved and FreeVault never hosts or scans the file.

A `mirror_url` without a `sha256` is rejected, as is approval for a license outside the allowlist.

The download redirect is integrity-aware. When the last check is older than `INSTALLER_VERIFICATION_TTL_HOURS` (default 168), the Worker streams the mirror through an incremental SHA-256 hasher before redirecting. A size or digest mismatch sets the asset to `unavailable` and returns `409`; a temporary mirror outage returns `503` without withdrawing the approval. Verification streams the file, so memory use stays flat regardless of installer size. Use the admin `verify` endpoint to force the check after uploading or rotating a mirror.

The app detail page groups approved installers into separate **Windows** and **Android** sections (plus macOS/Linux when available). Each section preselects the visitor's architecture, shows build size and SHA-256, flags when a newer upstream release is tracked, and keeps the official download as a fallback. The desktop Tauri shell hands the stable download endpoint to the system browser, so mirrors still work without bundling binaries in the app.

### Installer storage

Mirrored builds are stored in GitHub Releases. Each build gets one release, tagged `mirror-<slug>-<version>-<platform>-<arch>`, holding:

- the installer file
- `SHA256SUMS` (GNU coreutils format)
- `metadata.json` (source URL, digest, size, license, mirror time)

`worker/src/services/storage/github.ts` implements the GitHub storage backend. Set `INSTALLER_MIRROR_REPO=owner/repo` and provide a `GITHUB_TOKEN` secret with `contents: write`. Uploads replace an existing asset with the same name, and the returned `browser_download_url` is written to `installer_assets.mirror_url`.

The storage layer is provider-agnostic, so an R2/S3 backend can be added later without changing API endpoints or the database schema.

### Release discovery

`POST /api/admin/installers/discover` inspects an application's GitHub releases, selects the best installer for a platform (MSI over EXE, APK for Android, native architecture over mismatches, never checksum/symbol/portable archives, never beta/nightly/canary builds), downloads it with a size cap, and verifies:

- the byte count against GitHub's reported asset size,
- the SHA-256 against GitHub's published asset digest when available.

It then mirrors the file through the storage backend and records an `installer_assets` row with `status=pending` and `redistribution_approved=false`. Nothing reaches users until an administrator approves the record. `dry_run` reports the chosen candidate without downloading.

```json
POST /api/admin/installers/discover
{"slugs": ["rufus"], "platform": "windows", "dry_run": true}
```

Set `INSTALLER_MAX_DOWNLOAD_BYTES` to match the Worker's memory budget. Discovery runs sequentially to stay inside GitHub rate limits.

### Curated mirrors

`backend/app/installer_seed.py` ships seven verified Windows mirrors (Rufus, MPC-HC, HandBrake, KeePassXC, Audacity, OBS Studio, qBittorrent). Each was downloaded from the project's official GitHub release, checked against GitHub's published SHA-256 digest, uploaded to a `mirror-*` release, and re-verified after upload. The corresponding assets are present in the seeded D1 catalog. Add new entries only after running discovery and verifying the digest.

---

## Tests

Worker API integration tests (22 tests, using a migrated and seeded D1 test database):

```powershell
cd worker
npm test
npm run typecheck
```

Frontend (50 tests):

```powershell
cd frontend
npm test
npm run build
```

FastAPI reference backend (104 tests):

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest -q
```

The Worker suite covers health and catalog counts, pagination and filters, trust labels, ratings upsert and rate limits, comments and admin moderation, suggestions, admin authentication and production token guards, installer validation/download redirects, comparison and release feeds, CORS/security headers, and JSON error handling. Frontend tests cover formatting and URL safety, app cards and status badges, the installer picker, search behavior, catalog filtering, the Explore route, ratings, and app detail download actions.

Run both production frontend and Worker checks before deploying:

```powershell
cd frontend
npm run build
cd ..\worker
npm test
npm run typecheck
```

---

## Project layout

```text
worker/
  src/
    index.ts          Hono Worker entry point, public/admin routes, middleware, cron handler
    env.ts            Worker bindings and production admin-token policy
    lib/              DB helpers, HTTP/CORS/rate limits, serializers, search, health, trust,
                      verification, GitHub API, SHA-256, installer logic, links, alternatives
    services/         Discovery, release refresh, health audit, suggestions, installer mirroring
    data/             direct_downloads.json bundled into the Worker
  migrations/         D1 schema migration(s)
  seed/               Generated D1 seed SQL
  scripts/            seed export and data sync helpers
  tests/              Vitest + Workers pool integration tests
  wrangler.jsonc      Worker, D1, vars, and cron configuration
frontend/
  src/
    components/       Shared UI
    pages/            Home, Explore, detail, categories, alternatives, recent, suggest, admin, legal
    services/         API client and desktop shell bridge
    test/             Vitest + Testing Library suite
    styles.css        Dark burgundy design system
  public/
    data/             Static catalogue snapshots for fast/offline rendering
    _headers          Security headers, CSP, caching
    _redirects        SPA fallback
    sw.js             Service worker
  src-tauri/          Desktop and Android shell (Rust, icons, window config, bundle settings)
  dist/               Production build output (generated)
backend/
  app/                Original FastAPI reference implementation
  tests/              Pytest suite
  scripts/            Catalogue snapshot exporter
scripts/              Direct-download catalog builder
.env.example          Safe local defaults for the FastAPI reference
```

---

## Production notes

- Live frontend: <https://freevault.pages.dev>
- Live API: <https://freevault-api.yasinshaiksk23.workers.dev>
- Set a long random `ADMIN_API_TOKEN` as a Worker secret and keep `ENVIRONMENT=production`. The Worker refuses admin requests when the token is missing or still the local default.
- Set `GITHUB_TOKEN` as a Worker secret to raise GitHub rate limits and enable installer mirroring.
- D1 is the persistent application store for catalog data, ratings, comments, suggestions, audit logs, and rate-limit state. Cloudflare Pages, the Worker, and D1 are the only production services.
- The Worker sets security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) and request IDs on API responses. Cloudflare Pages applies the CSP and security headers in `frontend/public/_headers`.
- Keep `.env`, `.dev.vars`, database files, and logs out of version control (see `.gitignore` and `worker/.gitignore`).
- Review the quarantine queue and audit log regularly. Discovery is intentionally conservative; a missing publication is preferable to an unverified one.
- The admin API uses one shared bearer token in this MVP. Add per-user accounts, scoped tokens, and token rotation before multi-operator use.

## Catalog freshness

Seed metadata reflects the curated snapshot (December 2026), including release versions and dates from official project sources. The Worker cron jobs refresh releases and audit links after deployment. Always verify downloads on the official project site before installing.
