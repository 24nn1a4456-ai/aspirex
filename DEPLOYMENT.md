# ASPIREXA production deployment handoff

This file documents the deployment contract that the current code actually
implements. It intentionally contains **no secret values**.

## Architecture

- `backend/server.js` is the API and authentication server. It serves every
  `/api/*` route; it is not the production frontend web server.
- `frontend/production-server.js` is the **production** static server + secure
  reverse proxy. It serves `frontend/`, routes `/admin`, `/admin/`, `/admin.html`,
  preserves SPA routes, exposes `/healthz`, proxies `/api` + `/uploads`, forwards
  methods, query strings, streaming bodies, cookies, authorization, `Set-Cookie`,
  and forwarded headers, enforces upstream timeouts, blocks dotfiles/path
  traversal/unsafe proxy targets, and handles graceful `SIGTERM`.
- `frontend/dev-server.js` is a **development-only** static server + proxy. It
  serves `frontend/` and proxies `/api` and `/uploads` to the backend.
- The active interview UI is `frontend/interview-app/interview-app.js` mounted
  in `#aspirex-interview-root`. It uses same-origin relative `/api` URLs.
- The admin portal is `frontend/admin.html`; both `/admin` and `/admin.html`
  should serve it. Admin APIs remain backend-only under `/api/admin/*`.
- The browser and API must be served from the **same origin** in production.
  Route `/api` and `/uploads` to the backend at the reverse proxy; do not run
  `frontend/dev-server.js` in production.

## Required production environment variables

Set these on the backend host. Names only; put values in the host secret store
or a backend-only `.env` that is never committed.

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | optional (default `3000`) | Backend listen port |
| `APP_BASE_URL` | recommended | Public `https://…` origin, no path/trailing slash. Enables Secure cookies, CORS and password-reset links |
| `SESSION_SECRET` | recommended | Signs session cookies. Keeps sessions valid across restarts |
| `ASPIREX_DB_PATH` | recommended | Writable path for the JSON database (default `.data/cc_db.local.json`) |
| `ADMIN_USERNAME` | required | Admin portal username |
| `ADMIN_PASSWORD` | required | Admin portal password |
| `GEMINI_API_KEY` | optional | AI evaluation, STT and TTS voice. Local rubric engine is used without it |
| `GEMINI_MODEL` | optional | Gemini model override |
| `GOOGLE_CLIENT_ID` | optional | Google sign-in |
| `GOOGLE_CLIENT_SECRET` | optional | Google sign-in |
| `GOOGLE_OAUTH_REDIRECT` | optional | Exact callback URL when it is not derived from the request |
| `SUPABASE_URL` | optional | Supabase project URL |
| `SUPABASE_ANON_KEY` / `SUPABASE_PUBLISHABLE_KEY` | optional | Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY` | optional | Supabase server key (backend only, never frontend) |
| `RESEND_API_KEY` | optional | Password-reset email |
| `RESEND_FROM_EMAIL` | optional | Verified sender address |
| `LIVEAVATAR_API_KEY`, `LIVEAVATAR_SANDBOX`, `LIVEAVATAR_AVATAR_FEMALE`, `LIVEAVATAR_AVATAR_MALE`, `LIVEAVATAR_VOICE_FEMALE`, `LIVEAVATAR_VOICE_MALE` | optional | HeyGen LiveAvatar interviewer |

Do **not** set `ASPIREX_DISABLE_SUPABASE=1` in production. That flag exists only
for hermetic automated tests.

## Startup commands

Backend API:

```bash
cd /srv/aspirexa
npm ci --omit=dev        # no runtime dependencies today; keeps installs reproducible
NODE_ENV=production PORT=3000 node backend/server.js
```

Production frontend + reverse proxy (same origin; Node.js built-ins; no Nginx
required):

```bash
NODE_ENV=production node frontend/production-server.js
```

Set `PORT`, `BACKEND_URL`, and optional `UPSTREAM_TIMEOUT_MS` in the process
environment. `PORT` defaults to `3000`; `BACKEND_URL` defaults to
`http://localhost:3000`. Bind address is `0.0.0.0`. `BACKEND_URL` must be an
`http(s)` origin without embedded credentials. `/healthz` returns
`{"status":"ok"}`. Do **not** run `frontend/dev-server.js` in production.

An Nginx alternative remains documented below.

Health check:

```bash
curl -fsS http://127.0.0.1:3000/api/health
# {"success":true,"status":"ok","uptimeSeconds":...,"timestamp":"..."}
```

Local development (two processes, frontend on `:4000`, API on `:3000`):

```bash
# terminal 1
npm start                      # backend on :3000

# terminal 2
cd frontend && PORT=4000 BACKEND_URL=http://localhost:3000 node dev-server.js
```

`frontend/dev-server.js` injects `window.ASPIREX_API_BASE` for the current
origin and proxies `/api` and `/uploads`; it is not a production requirement.

## Railway production (two Node services, no Nginx)

Create two Railway services from this repository. Do not run
`frontend/dev-server.js`. No secrets below are shown; set secret **names** with
values in Railway's encrypted variables, not in `.env` committed to Git.

### `Frontend` service

```text
Root Directory:       /
Build Command:        npm ci
Start Command:        node frontend/production-server.js
Healthcheck Path:     /healthz
```

Variables:

```text
PORT                  Railway injects this; do not hard-code a conflicting port
BACKEND_URL           http://${{Backend.RAILWAY_PRIVATE_DOMAIN}}:${{Backend.PORT}}
UPSTREAM_TIMEOUT_MS   30000   # optional; 1..120000 milliseconds
```

`BACKEND_URL` may instead point to the backend public HTTPS origin, e.g.
`https://${{Backend.RAILWAY_PUBLIC_DOMAIN}}`, when private networking is not
used. It must not contain embedded credentials. Replace `Backend` with the actual
Railway service name if it is not `Backend`. Private-network target port must
match backend `PORT`. `BACKEND_URL` is server-only; browser API calls remain
same-origin `/api`, `/uploads`; do not set `window.ASPIREX_API_BASE` for this
Railway layout.

### `Backend` service

```text
Root Directory:       /
Build Command:        npm ci
Start Command:        node backend/server.js
Healthcheck Path:     /api/health
```

Variables:

```text
NODE_ENV=production
PORT                  Railway injects; don't hard-code; target port must match Frontend BACKEND_URL
APP_BASE_URL=https://${{Frontend.RAILWAY_PUBLIC_DOMAIN}}
ASPIREX_DB_PATH=/data/cc_db.local.json
SESSION_SECRET=<secret>
ADMIN_USERNAME=<secret>
ADMIN_PASSWORD=<secret>
```

Optional external integrations, values supplied only in Railway secrets:

```text
GEMINI_API_KEY
GEMINI_MODEL
SARVAM_API_KEY
LIVEAVATAR_API_KEY
LIVEAVATAR_SANDBOX
LIVEAVATAR_AVATAR_FEMALE
LIVEAVATAR_AVATAR_MALE
LIVEAVATAR_VOICE_FEMALE
LIVEAVATAR_VOICE_MALE
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
GOOGLE_OAUTH_REDIRECT
SUPABASE_URL
SUPABASE_ANON_KEY / SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY
RESEND_API_KEY
RESEND_FROM_EMAIL
```

For Google sign-in, authorized JavaScript origin and production callback both use
the frontend origin. Unless `GOOGLE_OAUTH_REDIRECT` explicitly overrides it,
callback = `https://${{Frontend.RAILWAY_PUBLIC_DOMAIN}}/api/auth/google/callback`.
If set, `GOOGLE_OAUTH_REDIRECT` must exactly match Google Cloud Console.

`APP_BASE_URL` must be `https://` + frontend public domain, no path or trailing
slash. HTTPS enables `Secure`. `CORS` accepts `APP_BASE_URL`. `X-Forwarded-Proto`
/ `X-Forwarded-Host`, preserved by `frontend/production-server.js`, let backend
generate correct `/uploads` public URLs.

### Railway volumes

Attach persistent volumes; ephemeral container filesystems are not production
persistence. Back up before deploying and test restore.

```text
Backend volume mount: /data                 → ASPIREX_DB_PATH=/data/cc_db.local.json
Backend volume mount: /app/backend/uploads → uploaded files, if repo root is /app
```

Do not mount volumes at `/app`, `/app/frontend`, `.env`, `.data` inside repo
with test data, or Git files. Confirm actual repo root before choosing upload
mount. Without a persistent upload volume, `/uploads/*` returns `404` after
restart/deploy. Without a persistent DB volume, local JSON is lost. Supabase does
not replace backend `/uploads` persistence in current code. Railway HTTPS is
terminated by Railway; `X-Forwarded-Proto: https` is preserved. No `localhost`
API URLs, test DB, `ASPIREX_DISABLE_SUPABASE`, or test credentials in production.

### Same-origin routes in production

```text
/                    frontend/index.html
/admin               frontend/admin.html
/admin/              frontend/admin.html
/admin.html          frontend/admin.html
/admin*              no separate backend; only /admin, /admin/, /admin.html required
/api/*               backend /api/*, methods + query + body + cookies + Authorization
/uploads/*           backend /uploads/*, methods + query + streaming + cookies
/healthz             production frontend readiness
/api/health          backend readiness
```

Unknown non-asset routes fall back to student `index.html`; unknown assets return
`404`. Static files use safe `public, max-age=31536000, immutable`; HTML uses
`no-store`. HTML responses are no-store. `.env`, `.git`, `.data`, dotfiles, path
traversal, symlink escape, backend environment variables, arbitrary proxy hosts,
and schemes outside `http(s)` are blocked.

## Reverse proxy (same origin; Nginx alternative)

The proxy must:

1. Serve `frontend/` as static files for `/`, `/admin`, `/admin.html`, and the
   SPA entry point.
2. Forward `/api/*` and `/uploads/*` to the backend unchanged (method, body,
   cookies, `Authorization`, `Origin`, `X-Forwarded-Proto`, `X-Forwarded-Host`).
3. Preserve `Set-Cookie` from the backend (do not strip it).
4. Terminate HTTPS and forward `X-Forwarded-Proto: https`.
5. Return the SPA entry point for unknown non-asset paths (the app uses hash
   routing, so normal deep links are not required).

Example nginx server block (replace `aspirexa.example.com`):

```nginx
server {
  listen 443 ssl http2;
  server_name aspirexa.example.com;

  root /srv/aspirexa/frontend;
  index index.html;

  client_max_body_size 20m;

  location /api/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header Cookie $http_cookie;
    proxy_pass_request_headers on;
  }

  location /uploads/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
  }

  location = /admin { rewrite ^ /admin.html last; }
  location = /admin/ { rewrite ^ /admin.html last; }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

## Persistence and backups

- Back up the JSON database file (`ASPIREX_DB_PATH`, default
  `.data/cc_db.local.json`) before deploys.
- Back up `backend/uploads/`. It contains student-uploaded material and is
  never served from a public directory listing.
- Do not run destructive migrations. The app has no migration runner; the JSON
  store is created and extended in place.

## Security checklist

- `APP_BASE_URL` must be the public `https://` origin so session and admin
  cookies are emitted with `Secure`.
- `.env` must stay untracked and backend-only.
- Supabase service-role/secret keys must never appear in `frontend/`.
- Keep `GOOGLE_OAUTH_REDIRECT` exactly equal to the Google Cloud authorized
  redirect URI.
- `/api/health` is public and returns no secrets.
- Rotate any credential that was ever exposed before going live.

## Not included

There is no CI workflow, container image, or hosting-provider manifest in the
repository. The commands above are the actual supported deployment path; adapt
the proxy block to the chosen host (nginx, Caddy, a managed Node host, etc.)
without changing the URL contract.
