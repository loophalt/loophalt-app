# Loophalt App — the web app

The hosted half of [Loophalt](https://github.com/loophalt/loophalt): a
directly-installable **GitHub App** for the Loophalt security scanner,
delivered the CodeRabbit/Greptile way — install it on GitHub, control it
from this website. No workflow file in your repo, no config, no runner
minutes.

**Engine:** the scanner itself is vendored verbatim from
`loophalt/loophalt` **v1.4.0** into `api/scan.py` (see the banner at the
top of that file) and runs as a Vercel Python serverless function
(`POST /api/scan`, authenticated with an internal shared secret). The
hosted App therefore runs exactly the same 112-rule engine as the CLI
and the GitHub Action.

## What works

- **Landing page** (`/`) — product site for the App: install CTA,
  how-it-works, coverage, FAQ.
- **GitHub App webhooks** (`POST /api/webhook`) — installation events are
  recorded; `pull_request` events (opened / reopened / synchronize) fetch
  the PR's changed files **with contents** at the head SHA via an
  installation token, scan them with the vendored engine, and post:
  - a **Loophalt check run** with line annotations (max 50) — `failure`
    if any critical/high finding, `neutral` if only medium, `success`
    if clean;
  - one **updatable summary comment** (marker `<!-- loophalt-app -->`).
  Scans are stored in Turso (`loophalt_scans`) and shown on the dashboard.
- **Dashboard** (`/dashboard`) — installations and recent scans with
  severity counts and check conclusions.
- **GitHub OAuth login** — wired end to end; activates when
  `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` are set. Until
  then the login page shows an honest "setup pending" state. The same
  honesty applies before the GitHub App exists: webhook events are
  recorded as payload-only rows that say nothing was scanned.

## GitHub App settings (when creating the App)

- **Webhook URL:** `https://<production-domain>/api/webhook`
- **Events:** Pull request (plus the default installation events)
- **Permissions:** Pull requests: Read & write · Checks: Read & write ·
  Contents: Read-only · Metadata: Read-only
- **OAuth callback URL:** `https://<production-domain>/api/auth/github/callback`

## Environment variables

| Variable | Purpose |
| --- | --- |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | libSQL storage (installations + scans) |
| `SESSION_SECRET` | signs the login session cookie |
| `SCAN_INTERNAL_SECRET` | authenticates the TS → Python scan call |
| `NEXT_PUBLIC_GITHUB_APP_SLUG` | App slug used in install links (`loophalt-scanner`) |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` | App credentials (JWT → installation tokens) |
| `GITHUB_WEBHOOK_SECRET` | webhook signature verification |
| `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET` | "Login with GitHub" |

## Stack

Next.js (App Router) on Vercel · one Python serverless function for the
vendored scanner · Turso (libSQL) · node `crypto` only for JWT/RS256 —
no other runtime dependencies beyond Next/React and `@libsql/client`.

MIT licensed.
