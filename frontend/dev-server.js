/*
 * ASPIREXA frontend dev server with API proxy.
 *
 * The React Interview Studio bundle uses same-origin relative "/api" URLs.
 * When the frontend is served on :4000 and the backend API runs on :3000, those
 * requests must be forwarded to the backend. This tiny dependency-free server
 * does exactly that: it serves the static frontend and proxies "/api" and
 * "/uploads" to the backend.
 *
 * Production deployments normally terminate TLS at a reverse proxy that routes
 * "/api" and "/uploads" to the backend, so no behaviour there is changed.
 *
 * Usage: node dev-server.js   (PORT / BACKEND_URL are optional)
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4000);
const BACKEND = (process.env.BACKEND_URL || process.env.API_ORIGIN || 'http://localhost:3000').replace(/\/+$/, '');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8'
};

function proxy(req, res) {
  let target;
  try {
    target = new URL(req.url, BACKEND);
  } catch (err) {
    res.statusCode = 400;
    return res.end('Bad request');
  }
  const headers = { ...req.headers, host: target.host };
  // Keep generated public URLs (including /uploads) pointed at the frontend
  // origin. Preserve reverse-proxy-supplied forwarded headers when present.
  headers['x-forwarded-proto'] = headers['x-forwarded-proto'] || 'http';
  headers['x-forwarded-host'] = headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  const upstream = http.request({
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port || 80,
    method: req.method,
    path: target.pathname + target.search,
    headers
  }, upRes => {
    res.writeHead(upRes.statusCode || 502, upRes.headers);
    upRes.pipe(res);
  });
  upstream.on('error', err => {
    const reason = err.code || err.message || 'Backend unavailable';
    const error = `Backend proxy error: ${reason}. Check BACKEND_URL and confirm backend/server.js is listening.`;
    if (!res.headersSent) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify({ success: false, error, code: 'BACKEND_UNAVAILABLE' }));
  });
  req.pipe(upstream);
}

function requestOrigin(req) {
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${String(host).split(',')[0].trim()}`;
}

function sendFile(req, res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.statusCode = 404;
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.html') {
      res.statusCode = 200;
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      res.setHeader('Content-Length', stat.size);
      return fs.createReadStream(filePath).pipe(res);
    }
    // Make the same-origin proxy authoritative for API calls: route the app's
    // API base through this server and rewrite the legacy hardcoded :3000 shim
    // so the React bundle, app.js and admin.js all use the proxied backend.
    const origin = requestOrigin(req);
    fs.readFile(filePath, 'utf8', (readErr, html) => {
      if (readErr) {
        res.statusCode = 500;
        return res.end('Unable to read file');
      }
      let out = html.split('http://localhost:3000').join(origin);
      const inject = `<script>window.ASPIREX_API_BASE=${JSON.stringify(origin)};</script>`;
      if (/<head([^>]*)>/i.test(out)) {
        out = out.replace(/<head([^>]*)>/i, m => m + inject);
      } else {
        out = inject + out;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(out);
    });
  });
}

const server = http.createServer((req, res) => {
  const rawPath = String(req.url || '/');
  if (rawPath === '/api' || rawPath.startsWith('/api/') ||
      rawPath === '/uploads' || rawPath.startsWith('/uploads/')) {
    return proxy(req, res);
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(rawPath, `http://localhost:${PORT}`).pathname);
  } catch (err) {
    res.statusCode = 400;
    return res.end('Bad request');
  }
  if (pathname === '/') pathname = '/index.html';
  // Keep the admin portal reachable at the conventional /admin URL. Without
  // this, the SPA fallback would render the student application instead.
  if (pathname === '/admin' || pathname === '/admin/') pathname = '/admin.html';

  const filePath = path.join(ROOT, path.normalize(pathname));
  if (!filePath.startsWith(ROOT)) {
    res.statusCode = 403;
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stat) => {
    if (!err && stat.isFile()) return sendFile(req, res, filePath);
    // Directory or unknown route: fall back to the SPA entry point when the
    // request does not look like a static asset.
    if (!path.extname(pathname)) return sendFile(req, res, path.join(ROOT, 'index.html'));
    res.statusCode = 404;
    res.end('Not found');
  });
});

server.on('error', err => {
  console.error(`Frontend dev server error on port ${PORT}:`, err.message);
});

server.listen(PORT, () => {
  console.log(`Frontend dev server on http://localhost:${PORT}/ (proxying /api and /uploads to ${BACKEND})`);
});

module.exports = server;
