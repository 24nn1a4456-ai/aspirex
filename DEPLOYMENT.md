# ASPIREXA production deployment handoff

This file documents the deployment contract that the current code actually
implements. It intentionally contains **no secret values**.

## Architecture

- `backend/server.js` is the API and authentication server. It serves every
  `/api/*` route; it is not the production frontend web server.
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

Production frontend + reverse proxy (same origin; serve `frontend/` as `root`,
not `frontend/dev-server.js`):

```bash
nginx -t                 # validate the site configuration
nginx -s reload          # or use the host service manager to restart nginx
```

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

## Reverse proxy (same origin)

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
