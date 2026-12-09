const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const interviewAgent = require('./interview-agent');
const interviewModels = require('./interview-models');

const ROOT = path.resolve(__dirname, '..');
const FRONTEND_DIR = path.join(ROOT, 'frontend');
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(ROOT, '.data');
const DB_PATH = process.env.ASPIREX_DB_PATH ? path.resolve(process.env.ASPIREX_DB_PATH) : path.join(DATA_DIR, 'cc_db.local.json');
const DB_DIR = path.dirname(DB_PATH);
const COURSE_IDS = new Set([
  'programming-fundamentals',
  'python-and-java',
  'core-computer-science',
  'ai-genai-agentic-ai',
  'data-engineering',
  'devops-fundamentals',
  'agile-development',
  'placement-preparation',
  'ai-ml-mastery',
  'dsa-interview-prep',
  'java-backend-dev',
  'python-complete-dev',
  'system-design-hld',
  'generative-ai-apps',
  'c-programming-core',
  'placement-prep-mastery',
  'cs-fundamentals-core',
  'interview-prep-technical',
  'hr-behavioral-prep'
]);

// ── Safe Environment Loading (Never exposed to client) ──
function loadEnv() {
  const env = Object.assign({}, process.env);
  const envPath = path.join(ROOT, '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split(/\r?\n/).forEach(line => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const idx = trimmed.indexOf('=');
        const k = trimmed.slice(0, idx).trim();
        let v = trimmed.slice(idx + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
          v = v.slice(1, -1);
        }
        if (!env[k]) env[k] = v;
      }
    });
  }
  return env;
}

const ENV = loadEnv();
const GEMINI_API_KEY = (ENV.GEMINI_API_KEY || '').trim();
<<<<<<< HEAD
const SARVAM_API_KEY = (ENV.SARVAM_API_KEY || '').trim();
const ADMIN_USERNAME = (ENV.ADMIN_USERNAME || 'admin123').trim();
const ADMIN_PASSWORD = (ENV.ADMIN_PASSWORD || 'aspirex2026');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const adminLoginAttempts = new Map();

function getAuthenticatedAdmin(req, db) {
  const cookies = parseCookies(req);
  const token = cookies.ax_admin_session;
  if (!token) return null;
  const payload = verifyToken(token, db.secret);
  if (!payload || payload.role !== 'admin' || !payload.username) return null;
  return { username: payload.username, role: 'admin' };
}
=======
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
const RESEND_API_KEY = (ENV.RESEND_API_KEY || '').trim();
const RESEND_FROM_EMAIL = (ENV.RESEND_FROM_EMAIL || '').trim();
const APP_BASE_URL = (ENV.APP_BASE_URL || '').trim().replace(/\/+$/, '');
const passwordResetRequests = new Map();
const GEMINI_MODELS = [
  (ENV.GEMINI_MODEL || '').trim() || 'gemini-2.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.0-flash'
].filter((v, i, a) => v && a.indexOf(v) === i);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// ── Local Persistent Per-Student Store ──
function ensureDb() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = {
      secret: ENV.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
      users: {},
      interviews: [],
      interviewSessions: {},
      interviewQuestions: {},
      candidateResponses: {},
      evaluationScores: {},
      interviewReports: {}
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch (e) {
    throw new Error('Local database is unreadable; refusing to replace existing data.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Local database has an invalid structure.');
  }

  let changed = false;
  if (typeof parsed.secret !== 'string' || !parsed.secret.trim()) {
    parsed.secret = ENV.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
    changed = true;
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, 'users')) {
    parsed.users = {};
    changed = true;
  } else if (!parsed.users || typeof parsed.users !== 'object' || Array.isArray(parsed.users)) {
    throw new Error('Local database has an invalid users collection.');
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, 'interviews')) {
    parsed.interviews = [];
    changed = true;
  } else if (!Array.isArray(parsed.interviews)) {
    throw new Error('Local database has an invalid interviews collection.');
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, 'interviewSessions') || !parsed.interviewSessions || typeof parsed.interviewSessions !== 'object' || Array.isArray(parsed.interviewSessions)) {
    parsed.interviewSessions = {};
    changed = true;
  }
  if (interviewModels.ensureInterviewCollections(parsed)) {
    changed = true;
  }
  if (changed) writeDb(parsed);
  return parsed;
}

function readDb() {
  return ensureDb();
}

function writeDb(db) {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  const tmpPath = DB_PATH + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

// ── Password Hashing & Signed HttpOnly Session Cookies ──
function hashPassword(password, salt) {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(computed, expectedBuf);
}

function signToken(payload, secret) {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  header.split(';').forEach(pair => {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      cookies[k] = decodeURIComponent(v);
    }
  });
  return cookies;
}

function getAuthenticatedUser(req, db) {
  const cookies = parseCookies(req);
  const token = cookies.cc_session;
  if (!token) return null;
  const payload = verifyToken(token, db.secret);
  if (!payload || !payload.uid) return null;
  const user = db.users[payload.uid];
  return user || null;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    college: user.college || '',
    createdAt: user.createdAt
  };
}

function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie', `cc_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'cc_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
}

function sendPasswordResetEmail(to, resetUrl) {
  const body = JSON.stringify({
    from: RESEND_FROM_EMAIL,
    to: [to],
    subject: 'Reset your ASPIREX password',
    text: `Use this link to reset your ASPIREX password. It expires in 30 minutes:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use this link to reset your ASPIREX password. It expires in 30 minutes:</p><p><a href="${resetUrl}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`
  });

  return new Promise((resolve, reject) => {
    const request = https.request({
      hostname: 'api.resend.com',
      path: '/emails',
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, response => {
      response.resume();
      response.on('end', () => {
        if (response.statusCode >= 200 && response.statusCode < 300) return resolve();
        reject(new Error(`Email provider returned HTTP ${response.statusCode}.`));
      });
    });
    request.setTimeout(10000, () => request.destroy(new Error('Email provider request timed out.')));
    request.on('error', reject);
    request.end(body);
  });
}

function isPasswordResetRateLimited(req) {
  const key = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const current = passwordResetRequests.get(key);
  if (!current || now - current.startedAt >= windowMs) {
    passwordResetRequests.set(key, { startedAt: now, count: 1 });
    return false;
  }
  if (current.count >= 5) return true;
  current.count += 1;
  if (passwordResetRequests.size > 10000) {
    for (const [address, entry] of passwordResetRequests) {
      if (now - entry.startedAt >= windowMs) passwordResetRequests.delete(address);
    }
  }
  return false;
}

// ── Response & Body Helpers ──
function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', err => reject(err));
  });
}

function getLiveAvatarConfig(env) {
  const sandbox = String(env.LIVEAVATAR_SANDBOX || '').trim().toLowerCase() === 'true';
  return {
    apiKey: String(env.LIVEAVATAR_API_KEY || '').trim(),
    sandbox,
    avatarIds: {
      female: String(env.LIVEAVATAR_AVATAR_FEMALE || '').trim(),
      male: String(env.LIVEAVATAR_AVATAR_MALE || '').trim()
    },
    voiceIds: {
      female: String(env.LIVEAVATAR_VOICE_FEMALE || '').trim(),
      male: String(env.LIVEAVATAR_VOICE_MALE || '').trim()
    }
  };
}

function callLiveAvatarApi(method, apiPath, apiKey, body) {
  const payload = body ? JSON.stringify(body) : '';
  return new Promise((resolve, reject) => {
    const request = https.request({
      hostname: 'api.liveavatar.com',
      path: apiPath,
      method,
      headers: {
        'X-API-KEY': apiKey,
        Accept: 'application/json',
        ...(payload ? {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        } : {})
      },
      timeout: 15000
    }, response => {
      let responseBody = '';
      response.on('data', chunk => {
        responseBody += chunk;
        if (responseBody.length > 2 * 1024 * 1024) {
          request.destroy(new Error('LiveAvatar returned an unexpectedly large response.'));
        }
      });
      response.on('end', () => {
        let parsed;
        try {
          parsed = JSON.parse(responseBody);
        } catch (e) {
          const error = new Error('LiveAvatar returned an invalid response.');
          error.statusCode = 502;
          return reject(error);
        }
        if (response.statusCode < 200 || response.statusCode >= 300) {
          const message = (parsed && (parsed.message || (parsed.error && parsed.error.message))) ||
            `LiveAvatar returned HTTP ${response.statusCode}.`;
          const error = new Error(message);
          error.statusCode = response.statusCode >= 500 ? 502 : response.statusCode;
          return reject(error);
        }
        resolve(parsed && Object.prototype.hasOwnProperty.call(parsed, 'data') ? parsed.data : parsed);
      });
    });
    request.on('timeout', () => request.destroy(new Error('LiveAvatar request timed out.')));
    request.on('error', error => {
      if (!error.statusCode) error.statusCode = 502;
      reject(error);
    });
    request.end(payload || undefined);
  });
}

async function stopLiveAvatarSession(session) {
  if (!session.liveAvatarSessionId) return;
  const config = getLiveAvatarConfig(ENV);
  if (!config.apiKey) throw new Error('LIVEAVATAR_API_KEY is missing; the LiveAvatar session could not be stopped remotely.');
  await callLiveAvatarApi('POST', '/v1/sessions/stop', config.apiKey, {
    session_id: session.liveAvatarSessionId,
    reason: 'USER_CLOSED'
  });
  delete session.liveAvatarSessionId;
}

// ── Answer Validation (Server-Side Gatekeeper) ──
function validateCandidateAnswer({ question, answer, code, isCoding }) {
  const text = String(answer || '').trim();
  const codeText = String(code || '').trim();

  if (!text && !codeText) {
    return { valid: false, reason: 'Please enter or dictate an answer before submitting for evaluation.' };
  }

  const combined = isCoding ? `${text} ${codeText}`.trim() : text;
  if (combined.length < 20) {
    return { valid: false, reason: 'Your response is too brief to evaluate meaningfully. Please provide a complete thought (at least 20 characters).' };
  }

  // Detect keyboard mash / repeated character spam (e.g., "aaaaaaa", "asdfasdf", "111111")
  if (/(.)\1{5,}/i.test(text) || /(.)\1{7,}/i.test(combined)) {
    return { valid: false, reason: 'Your response appears to contain repeated characters. Please provide a genuine explanation.' };
  }

  const normalized = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const blockedPlaceholders = new Set([
    'idk', 'i dont know', "i don't know", 'dont know', 'nothing', 'none', 'na', 'n a',
    'skip', 'pass', 'test', 'testing', 'hello', 'hi', 'asdf', 'qwerty', 'xyz', 'abc',
<<<<<<< HEAD
    'no idea', 'not sure', 'blah', 'lorem ipsum', 'please review my submitted code solution'
  ]);
  if ((!isCoding || !codeText) && blockedPlaceholders.has(normalized)) {
=======
    'no idea', 'not sure', 'blah', 'lorem ipsum'
  ]);
  if (!isCoding && blockedPlaceholders.has(normalized)) {
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
    return { valid: false, reason: 'Placeholder text cannot be graded as an interview answer. Provide your reasoning or use "Skip Question".' };
  }

  // Word-level checks for natural-language explanations
  const words = normalized.split(' ').filter(Boolean);
  const meaningfulWords = words.filter(w => w.length >= 2 && /[a-z]/.test(w));
  if (!isCoding && meaningfulWords.length < 5) {
    return { valid: false, reason: 'Please write or speak at least 5 meaningful words explaining your answer.' };
  }
  if (isCoding && codeText.length < 25 && meaningfulWords.length < 5) {
    return { valid: false, reason: 'Please write code in the editor or explain your algorithmic approach in at least 5 words.' };
  }

  // Gibberish ratio check on non-code prose: check vowel presence across words
  if (text.length >= 20 && words.length >= 4) {
    const wordsWithVowels = words.filter(w => /[aeiouy]/i.test(w)).length;
    if (wordsWithVowels / words.length < 0.45) {
      return { valid: false, reason: 'Your response looks unreadable or contains gibberish. Please write a clear explanation.' };
    }
  }

  // Prevent verbatim copy-paste of the question prompt
  const qNorm = String(question || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (qNorm.length > 25 && normalized === qNorm) {
    return { valid: false, reason: 'You repeated the question prompt verbatim. Please answer the question in your own words.' };
  }

  return { valid: true };
}

// ── Resume File Text Extraction (In-Memory Only, Never Saved to Disk) ──
function extractTextFromDocxBuffer(buf) {
  // Scan ZIP local file headers (signature 0x04034b50) for word/document.xml
  let offset = 0;
  while (offset + 30 <= buf.length) {
    if (buf.readUInt32LE(offset) !== 0x04034b50) break;
    const compressionMethod = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const fileNameLen = buf.readUInt16LE(offset + 26);
    const extraFieldLen = buf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > buf.length) break;
    const fileName = buf.slice(nameStart, nameEnd).toString('utf8');
    const dataStart = nameEnd + extraFieldLen;
    // Note: if bit 3 of flags is set and compressedSize === 0, fall back to central directory scan
    if (compressedSize === 0 && (buf.readUInt16LE(offset + 6) & 0x08)) {
      break;
    }
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buf.length) break;

    if (fileName === 'word/document.xml') {
      const rawData = buf.slice(dataStart, dataEnd);
      const xmlBuf = compressionMethod === 8 ? zlib.inflateRawSync(rawData) : rawData;
      return xmlBuf
        .toString('utf8')
        .replace(/<w:p[^>]*>/g, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/[ \t]+/g, ' ')
        .replace(/\n\s+/g, '\n')
        .trim();
    }
    offset = dataEnd;
  }

  // Fallback Central Directory scan (for DOCX files using data descriptors)
  const eocdSig = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const eocdIdx = buf.lastIndexOf(eocdSig);
  if (eocdIdx >= 0 && eocdIdx + 22 <= buf.length) {
    let cdOffset = buf.readUInt32LE(eocdIdx + 16);
    const totalEntries = buf.readUInt16LE(eocdIdx + 10);
    for (let i = 0; i < totalEntries && cdOffset + 46 <= buf.length; i++) {
      if (buf.readUInt32LE(cdOffset) !== 0x02014b50) break;
      const compMethod = buf.readUInt16LE(cdOffset + 10);
      const compSize = buf.readUInt32LE(cdOffset + 20);
      const nameLen = buf.readUInt16LE(cdOffset + 28);
      const extraLen = buf.readUInt16LE(cdOffset + 30);
      const commentLen = buf.readUInt16LE(cdOffset + 32);
      const localOffset = buf.readUInt32LE(cdOffset + 42);
      const fileName = buf.slice(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');
      if (fileName === 'word/document.xml' && localOffset + 30 <= buf.length) {
        const lNameLen = buf.readUInt16LE(localOffset + 26);
        const lExtraLen = buf.readUInt16LE(localOffset + 28);
        const lDataStart = localOffset + 30 + lNameLen + lExtraLen;
        const rawData = buf.slice(lDataStart, lDataStart + compSize);
        const xmlBuf = compMethod === 8 ? zlib.inflateRawSync(rawData) : rawData;
        return xmlBuf
          .toString('utf8')
          .replace(/<w:p[^>]*>/g, '\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/[ \t]+/g, ' ')
          .trim();
      }
      cdOffset += 46 + nameLen + extraLen + commentLen;
    }
  }
  return '';
}

function extractTextFromPdfBuffer(buf) {
  const rawLatin = buf.toString('latin1');
  const pieces = [];

  // Extract FlateDecode streams and collect Tj/TJ text operators
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  const collectTextOps = (content) => {
    const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
    let m;
    while ((m = tjRegex.exec(content)) !== null) {
      const cleaned = m[1].replace(/\\([()\\])/g, '$1').replace(/\\n/g, ' ');
      if (/[a-zA-Z0-9]{2,}/.test(cleaned)) pieces.push(cleaned);
    }
    const tjArrRegex = /\[([\s\S]*?)\]\s*TJ/g;
    while ((m = tjArrRegex.exec(content)) !== null) {
      const sub = [];
      let sm;
      const inner = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
      while ((sm = inner.exec(m[1])) !== null) {
        sub.push(sm[1].replace(/\\([()\\])/g, '$1'));
      }
      if (sub.length) pieces.push(sub.join(''));
    }
  };

  while ((match = streamRegex.exec(rawLatin)) !== null) {
    const streamStr = match[1];
    const streamBuf = Buffer.from(streamStr, 'latin1');
    try {
      const inflated = zlib.inflateSync(streamBuf).toString('latin1');
      collectTextOps(inflated);
    } catch (e) {
      collectTextOps(streamStr);
    }
  }

  return pieces.join(' ').replace(/\s+/g, ' ').trim();
}

// ── Gemini API Proxy with Model Fallback & Strict Error Reporting ──
function extractJsonFromText(text) {
  if (!text) return null;
  let cleaned = String(text).trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  let start = -1;
  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) start = firstBrace;
  else if (firstBracket !== -1) start = firstBracket;
  if (start > 0) cleaned = cleaned.slice(start);
  const lastBrace = cleaned.lastIndexOf('}');
  const lastBracket = cleaned.lastIndexOf(']');
  const end = Math.max(lastBrace, lastBracket);
  if (end !== -1 && end < cleaned.length - 1) cleaned = cleaned.slice(0, end + 1);
  return JSON.parse(cleaned);
}

function callGeminiWithModel(model, prompt, temperature = 0.35, maxTokens = 2048) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        topP: 0.85,
        maxOutputTokens: maxTokens,
        responseMimeType: 'application/json'
      }
    });

    const options = {
      hostname: 'generativelanguage.googleapis.com',
      port: 443,
      path: `/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: 18000
    };

    const req = https.request(options, apiRes => {
      let body = '';
      apiRes.on('data', chunk => { body += chunk; });
      apiRes.on('end', () => {
        if (apiRes.statusCode >= 400) {
          let apiMsg = `HTTP ${apiRes.statusCode}`;
          try {
            const errJson = JSON.parse(body);
            if (errJson.error && errJson.error.message) apiMsg = errJson.error.message;
          } catch (e) {}
          const err = new Error(apiMsg);
          err.statusCode = apiRes.statusCode;
          reject(err);
          return;
        }
        try {
          const json = JSON.parse(body);
          const candidate = json.candidates && json.candidates[0];
          const text = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0]
            ? candidate.content.parts[0].text
            : '';
          if (!text) {
            const err = new Error('Empty response received from AI provider.');
            err.statusCode = 502;
            reject(err);
            return;
          }
          resolve(text);
        } catch (parseErr) {
          const err = new Error('Malformed response from AI provider.');
          err.statusCode = 502;
          reject(err);
        }
      });
    });

    req.on('error', e => {
      const err = new Error(`Network interruption while contacting AI service: ${e.message}`);
      err.code = 'NETWORK_ERROR';
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      const err = new Error('AI service timed out. Please retry.');
      err.code = 'TIMEOUT';
      reject(err);
    });

    req.write(payload);
    req.end();
  });
}

async function callGeminiJson(prompt, temperature = 0.35, maxTokens = 2048) {
  if (!GEMINI_API_KEY) {
    const err = new Error('GEMINI_API_KEY is not configured on the server. Add your key to .env to enable live AI generation and grading.');
    err.code = 'NO_API_KEY';
    err.statusCode = 503;
    throw err;
  }

  let lastErr = null;
  for (let i = 0; i < GEMINI_MODELS.length; i++) {
    const model = GEMINI_MODELS[i];
    try {
      const text = await callGeminiWithModel(model, prompt, temperature, maxTokens);
      const parsed = extractJsonFromText(text);
      return { parsed, model };
    } catch (err) {
      lastErr = err;
      // Only try next fallback model if current model returned 404 (model unavailable)
      if (err.statusCode === 404 && i < GEMINI_MODELS.length - 1) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error('AI request failed');
}

function generateGeminiSpeech(text, voice, style) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      model: 'gemini-3.8-flash-tts',
      input: [{
        type: 'user_input',
        content: [{
          type: 'text',
          text,
          annotations: [{ type: 'speech_metadata', style }]
        }]
      }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice }] }
    });

    const options = {
      hostname: 'generativelanguage.googleapis.com',
      port: 443,
      path: '/v1beta/interactions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY,
        'Content-Length': Buffer.byteLength(payload)
      },
      timeout: 45000
    };

    const req = https.request(options, apiRes => {
      let responseBody = '';
      apiRes.on('data', chunk => { responseBody += chunk; });
      apiRes.on('end', () => {
        let response;
        try {
          response = JSON.parse(responseBody);
        } catch (e) {
          const error = new Error('Malformed audio response from AI provider.');
          error.statusCode = 502;
          reject(error);
          return;
        }

        if (apiRes.statusCode >= 400) {
          const message = response.error && response.error.message
            ? response.error.message
            : `AI speech generation failed (HTTP ${apiRes.statusCode}).`;
          const error = new Error(message);
          error.statusCode = apiRes.statusCode === 429 ? 429 : 502;
          reject(error);
          return;
        }

        const outputStep = (response.steps || []).filter(step => step.type === 'model_output').pop();
        const audioPart = outputStep && Array.isArray(outputStep.content)
          ? outputStep.content.find(part => part.type === 'audio' && part.data)
          : null;
        if (!audioPart) {
          const error = new Error('AI provider returned no speech audio.');
          error.statusCode = 502;
          reject(error);
          return;
        }
        resolve({
          audio: audioPart.data,
          mimeType: audioPart.mime_type || 'audio/wav'
        });
      });
    });

    req.on('error', error => {
      const wrapped = new Error(`Network interruption while generating speech: ${error.message}`);
      wrapped.code = 'NETWORK_ERROR';
      reject(wrapped);
    });
    req.on('timeout', () => {
      req.destroy();
      const error = new Error('AI speech generation timed out. Please retry.');
      error.code = 'TIMEOUT';
      reject(error);
    });
    req.write(payload);
    req.end();
  });
}

function clampScore(val, fallback = 5) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(10, Math.max(1, Math.round(num * 10) / 10));
}

function saveConversationalSummaryToHistory(db, user, session, report) {
  if (!report || !report.evaluatedCount) return null;
  const existing = db.interviews.find(item => item.sessionId === session.id && item.userId === user.id);
  if (existing) return existing;

  const details = (report.questionByQuestion || []).map(item => ({
    question: item.question,
    category: item.topic,
    userAns: item.candidateAnswer,
    skipped: Boolean(item.skipped),
    score: item.score10,
    technicalScore: item.technicalCorrectness,
    communicationScore: item.communicationClarity,
    problemSolvingScore: item.logicalExplanation,
    relevanceScore: item.relevance,
    clarityScore: item.communicationClarity,
    verdict: item.verdict,
    idealAnswer: item.idealAnswer,
    explanation: item.explanation
  }));

    const record = {
    id: 'int_' + crypto.randomUUID(),
    sessionId: session.id,
    userId: user.id,
    interviewType: session.interviewType || interviewModels.normalizeInterviewType(null, session.track),
    track: session.track,
    role: session.role,
    technology: session.technology || '',
    company: session.company || '',
    experience: session.experience || '',
    difficulty: session.difficulty || 'Medium',
    finalAdaptiveDifficulty: session.currentDifficulty || session.difficulty || 'Medium',
    mode: session.mode || 'Live Voice Conversation',
    language: session.technology || session.language || '',
    score: report.overallScore10,
    percentage: report.overallScore100,
    technicalScore: Math.round((report.technicalKnowledgeScore / 10) * 10) / 10,
    communicationScore: Math.round((report.communicationScore / 10) * 10) / 10,
    problemSolvingScore: report.dimensions.problemSolvingAbility || report.dimensions.logicalExplanation,
    relevanceScore: report.dimensions.relevance,
    clarityScore: report.dimensions.communicationClarity,
    completenessScore: report.dimensions.completeness,
    conceptualScore: report.dimensions.conceptualUnderstanding,
    grade: report.grade,
    predictions: report.predictions || null,
    interviewerGender: session.avatar.interviewerGender,
    interviewerAvatarId: session.avatar.interviewerAvatarId,
    interviewerVoiceId: session.avatar.interviewerVoiceId,
    interviewerPersonality: session.avatar.interviewerPersonality,
    speakingSpeed: session.avatar.speakingSpeed,
    date: new Date().toISOString().slice(0, 10),
    createdAt: new Date().toISOString(),
    questionsCount: report.totalQuestionsAsked || details.length,
    evaluatedCount: report.evaluatedCount,
    durationUsedSec: report.durationUsedSec,
    evaluationSource: session.provider,
    details: details.slice(0, 20),
    report
  };

  db.interviews.unshift(record);
  return record;
}

// ── Main Request Handler ──
async function handleRequest(req, res) {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

<<<<<<< HEAD
  const origin = req.headers.origin;
  if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

=======
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
  const urlPath = (req.url || '/').split('?')[0];

  // ── 1. Authentication & Per-Student Session Endpoints ──
  if (urlPath === '/api/auth/register' && req.method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid registration request.' });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return sendJson(res, 400, { success: false, error: 'Invalid registration request.' });
    }

    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const college = String(body.college || '').trim();

    if (name.length < 2) return sendJson(res, 400, { success: false, error: 'Please enter your full name (at least 2 characters).' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { success: false, error: 'Please enter a valid email address.' });
    if (password.length < 6) return sendJson(res, 400, { success: false, error: 'Password must be at least 6 characters.' });

    const db = readDb();
    const existing = Object.values(db.users).find(u => u.email === email);
    if (existing) return sendJson(res, 409, { success: false, error: 'An account with this email already exists. Please sign in.' });

    const uid = 'stu_' + crypto.randomUUID();
    const { salt, hash } = hashPassword(password);
    const newUser = {
      id: uid,
      name,
      email,
      college,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
      enrolled: [],
      solved: {},
      testHistory: [],
      roadmapProgress: {}
    };
    db.users[uid] = newUser;
    writeDb(db);

    const token = signToken({ uid, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }, db.secret);
    setSessionCookie(res, token);
    return sendJson(res, 201, {
      success: true,
      user: sanitizeUser(newUser),
      state: { enrolled: [], solved: {}, testHistory: [], roadmapProgress: {} },
      interviews: []
    });
  }

  if (urlPath === '/api/auth/login' && req.method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid login request.' });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return sendJson(res, 400, { success: false, error: 'Invalid login request.' });
    }

    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const db = readDb();
    const user = Object.values(db.users).find(u => u.email === email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      return sendJson(res, 401, { success: false, error: 'Invalid email or password.' });
    }

    const token = signToken({ uid: user.id, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }, db.secret);
    setSessionCookie(res, token);

    const userInterviews = db.interviews.filter(item => item.userId === user.id);
    return sendJson(res, 200, {
      success: true,
      user: sanitizeUser(user),
      state: {
        enrolled: user.enrolled || [],
        solved: user.solved || {},
        testHistory: user.testHistory || [],
        roadmapProgress: user.roadmapProgress || {}
      },
      interviews: userInterviews
    });
  }

  if (urlPath === '/api/auth/forgot-password' && req.method === 'POST') {
    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL || !APP_BASE_URL) {
      return sendJson(res, 503, {
        success: false,
        error: 'Password reset email is not configured. Please contact ASPIREX support.'
      });
    }

    let baseUrl;
    try {
      baseUrl = new URL(APP_BASE_URL);
    } catch (e) {
      return sendJson(res, 503, {
        success: false,
        error: 'Password reset email is not configured. Please contact ASPIREX support.'
      });
    }
    const isLocalBaseUrl = ['localhost', '127.0.0.1', '[::1]'].includes(baseUrl.hostname);
    if (
      (baseUrl.protocol !== 'https:' && !(baseUrl.protocol === 'http:' && isLocalBaseUrl)) ||
      baseUrl.pathname !== '/' ||
      baseUrl.username ||
      baseUrl.password ||
      baseUrl.search ||
      baseUrl.hash
    ) {
      return sendJson(res, 503, {
        success: false,
        error: 'Password reset email is not configured. Please contact ASPIREX support.'
      });
    }
    if (isPasswordResetRateLimited(req)) {
      return sendJson(res, 429, {
        success: false,
        error: 'Too many password reset requests. Please try again later.'
      });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid password reset request.' });
    }
    const email = String(body && body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendJson(res, 400, { success: false, error: 'Please enter a valid email address.' });
    }

    const db = readDb();
    const user = Object.values(db.users).find(item => item.email === email);
    if (user) {
      const token = crypto.randomBytes(32).toString('base64url');
      user.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
      user.passwordResetExpiresAt = Date.now() + 30 * 60 * 1000;
      db.users[user.id] = user;
      writeDb(db);

      baseUrl.searchParams.set('reset', token);
      try {
        await sendPasswordResetEmail(email, baseUrl.toString());
      } catch (error) {
        console.error('Password reset email delivery failed:', error.message);
        return sendJson(res, 502, {
          success: false,
          error: 'We could not send the password reset email. Please try again later.'
        });
      }
    }

    return sendJson(res, 200, {
      success: true,
      message: 'If an account exists for this address, a reset link has been sent.'
    });
  }

  if (urlPath === '/api/auth/reset-password' && req.method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid password reset request.' });
    }

    const token = String(body && body.token || '');
    const password = String(body && body.password || '');
    if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) {
      return sendJson(res, 400, { success: false, error: 'This password reset link is invalid or expired.' });
    }
    if (password.length < 6) {
      return sendJson(res, 400, { success: false, error: 'Password must be at least 6 characters.' });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const db = readDb();
    const user = Object.values(db.users).find(item =>
      item.passwordResetTokenHash === tokenHash &&
      Number(item.passwordResetExpiresAt) > Date.now()
    );
    if (!user) {
      return sendJson(res, 400, { success: false, error: 'This password reset link is invalid or expired.' });
    }

    const { salt, hash } = hashPassword(password);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    delete user.passwordResetTokenHash;
    delete user.passwordResetExpiresAt;
    db.users[user.id] = user;
    writeDb(db);

    const resetSession = signToken({ uid: user.id, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }, db.secret);
    setSessionCookie(res, resetSession);
    const userInterviews = db.interviews.filter(item => item.userId === user.id);
    return sendJson(res, 200, {
      success: true,
      user: sanitizeUser(user),
      state: {
        enrolled: user.enrolled || [],
        solved: user.solved || {},
        testHistory: user.testHistory || [],
        roadmapProgress: user.roadmapProgress || {}
      },
      interviews: userInterviews
    });
  }

  if (urlPath === '/api/auth/logout' && req.method === 'POST') {
    clearSessionCookie(res);
    return sendJson(res, 200, { success: true });
  }

  if (urlPath === '/api/auth/me' && req.method === 'GET') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      return sendJson(res, 200, { authenticated: false, user: null, interviews: [], state: null });
    }
    const userInterviews = db.interviews.filter(item => item.userId === user.id);
    return sendJson(res, 200, {
      authenticated: true,
      user: sanitizeUser(user),
      state: {
        enrolled: user.enrolled || [],
        solved: user.solved || {},
        testHistory: user.testHistory || [],
        roadmapProgress: user.roadmapProgress || {}
      },
      interviews: userInterviews
    });
  }

  if (urlPath === '/api/student/enroll' && req.method === 'POST') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) return sendJson(res, 401, { success: false, error: 'Authentication required.' });
    try {
      const body = await readJsonBody(req);
      const courseId = String(body.courseId || '').trim();
      if (!COURSE_IDS.has(courseId)) {
        return sendJson(res, 404, { success: false, error: 'Course not found.' });
      }

      if (!Array.isArray(user.enrolled)) user.enrolled = [];
      const alreadyEnrolled = user.enrolled.indexOf(courseId) >= 0;
      if (!alreadyEnrolled) {
        user.enrolled.push(courseId);
        db.users[user.id] = user;
        writeDb(db);
      }
      return sendJson(res, 200, { success: true, courseId, alreadyEnrolled, enrolled: user.enrolled });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid enrollment request.' });
    }
  }

  // Sync student course/practice/test/roadmap progress per authenticated account
  if (urlPath === '/api/student/state' && req.method === 'POST') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) return sendJson(res, 401, { success: false, error: 'Authentication required.' });
    try {
      const body = await readJsonBody(req);
      if (body.solved && typeof body.solved === 'object') user.solved = body.solved;
      if (Array.isArray(body.testHistory)) user.testHistory = body.testHistory.slice(0, 100);
      if (body.roadmapProgress && typeof body.roadmapProgress === 'object') user.roadmapProgress = body.roadmapProgress;
      db.users[user.id] = user;
      writeDb(db);
      return sendJson(res, 200, { success: true });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid state payload.' });
    }
  }

  // ── 1b. Candy Crush Roadmap Level Progress & Unlocking Endpoints ──
  if (urlPath === '/api/roadmaps/progress' && req.method === 'POST') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) return sendJson(res, 401, { success: false, error: 'Authentication required.' });
    try {
      const body = await readJsonBody(req);
      const roadmapKey = String(body.roadmapKey || '').trim();
      const level = Math.max(1, parseInt(body.level, 10) || 1);
      const totalLevels = Math.max(level, parseInt(body.totalLevels, 10) || 6);
      const action = String(body.action || '').trim();

      if (!roadmapKey) {
        return sendJson(res, 400, { success: false, error: 'roadmapKey is required.' });
      }

      if (!user.roadmapProgress || typeof user.roadmapProgress !== 'object') {
        user.roadmapProgress = {};
      }
      if (!user.roadmapProgress[roadmapKey]) {
        user.roadmapProgress[roadmapKey] = {
          unlockedLevel: 1,
          currentLevel: 1,
          completedLevels: [],
          levelScores: {},
          levelStars: {},
          completedTopics: {},
          completedProjects: {},
          recommendedNext: {}
        };
      }

      const rp = user.roadmapProgress[roadmapKey];
      const lvlKey = String(level);

      if (level > (rp.unlockedLevel || 1)) {
        return sendJson(res, 403, { success: false, error: 'Level is locked. Complete the previous level first.' });
      }

      if (action === 'toggle_topic') {
        const topic = String(body.topic || '').trim();
        const allTopics = Array.isArray(body.allTopics) ? body.allTopics : [];
        if (!rp.completedTopics) rp.completedTopics = {};
        if (!Array.isArray(rp.completedTopics[lvlKey])) rp.completedTopics[lvlKey] = [];
        const list = rp.completedTopics[lvlKey];
        const idx = list.indexOf(topic);
        if (idx >= 0) list.splice(idx, 1);
        else if (topic) list.push(topic);

        // Compute recommended next uncompleted topics for this level
        if (!rp.recommendedNext) rp.recommendedNext = {};
        rp.recommendedNext[lvlKey] = allTopics.filter(t => list.indexOf(t) < 0).slice(0, 3);

        db.users[user.id] = user;
        writeDb(db);
        return sendJson(res, 200, { success: true, progress: rp });
      }

      if (action === 'toggle_project') {
        const projectTitle = String(body.projectTitle || '').trim();
        if (!rp.completedProjects) rp.completedProjects = {};
        if (!Array.isArray(rp.completedProjects[lvlKey])) rp.completedProjects[lvlKey] = [];
        const pList = rp.completedProjects[lvlKey];
        const pIdx = pList.indexOf(projectTitle);
        if (pIdx >= 0) pList.splice(pIdx, 1);
        else if (projectTitle) pList.push(projectTitle);

        db.users[user.id] = user;
        writeDb(db);
        return sendJson(res, 200, { success: true, progress: rp });
      }

      if (action === 'submit_assessment') {
        const score = Math.max(0, Number(body.score) || 0);
        const total = Math.max(1, Number(body.total) || 5);
        const passingScore = Number(body.passingScore) || 60;
        const percentage = Math.round((score / total) * 100);
        const passed = percentage >= passingScore;
        const stars = percentage >= 90 ? 3 : (percentage >= 75 ? 2 : (percentage >= passingScore ? 1 : 0));

        if (!rp.levelScores) rp.levelScores = {};
        if (!rp.levelStars) rp.levelStars = {};
        if (!Array.isArray(rp.completedLevels)) rp.completedLevels = [];

        const prevScore = Number(rp.levelScores[lvlKey] || 0);
        const prevStars = Number(rp.levelStars[lvlKey] || 0);
        rp.levelScores[lvlKey] = Math.max(prevScore, percentage);
        rp.levelStars[lvlKey] = Math.max(prevStars, stars);

        let unlockedNext = false;
        if (passed) {
          if (rp.completedLevels.indexOf(level) < 0) {
            rp.completedLevels.push(level);
            rp.completedLevels.sort((a, b) => a - b);
          }
          if (level < totalLevels && (rp.unlockedLevel || 1) <= level) {
            rp.unlockedLevel = level + 1;
            rp.currentLevel = level + 1;
            unlockedNext = true;
          } else {
            rp.currentLevel = Math.min(totalLevels, rp.unlockedLevel || level);
          }
        }

        db.users[user.id] = user;
        writeDb(db);
        return sendJson(res, 200, {
          success: true,
          passed,
          score,
          total,
          percentage,
          stars,
          unlockedNext,
          nextLevel: unlockedNext ? level + 1 : null,
          progress: rp
        });
      }

      return sendJson(res, 400, { success: false, error: 'Unsupported roadmap progress action.' });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid roadmap progress request.' });
    }
  }

  // ── 1c. Context-Aware AI Learning Assistant for Roadmap Levels ──
  if (urlPath === '/api/ai/roadmap-assistant' && req.method === 'POST') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in to use the AI Learning Assistant.' });
    try {
      const body = await readJsonBody(req);
      const roadmapKey = String(body.roadmapKey || '').trim();
      const level = Math.max(1, parseInt(body.level, 10) || 1);
      const levelTitle = String(body.levelTitle || '').trim();
      const topics = Array.isArray(body.topics) ? body.topics.map(String) : [];
      const completedTopics = Array.isArray(body.completedTopics) ? body.completedTopics.map(String) : [];
      const resources = Array.isArray(body.resources) ? body.resources : [];
      const miniProjects = Array.isArray(body.miniProjects) ? body.miniProjects : [];
      const actionType = String(body.actionType || 'ask').trim();
      const question = String(body.question || '').trim();

      const remainingTopics = topics.filter(t => completedTopics.indexOf(t) < 0);

      // Use Gemini AI when configured on server
      if (GEMINI_API_KEY) {
        try {
          const prompt = `You are the ASPIREX AI Learning Assistant.
Strict Context:
- Roadmap: "${roadmapKey}"
- Level ${level}: "${levelTitle}"
- Level Topics: ${JSON.stringify(topics)}
- Completed Topics by Student: ${JSON.stringify(completedTopics)}
- Remaining Topics: ${JSON.stringify(remainingTopics)}
- Available Mini Projects: ${JSON.stringify(miniProjects.map(p => p.title || p))}
- Action Type: "${actionType}"
- Student Question: "${question || 'Provide tailored guidance for this level.'}"

Rules:
1. Stay 100% relevant to "${roadmapKey}" Level ${level} ("${levelTitle}"). Never suggest unrelated roadmaps.
2. Be concise, practical, and structured.
3. Return strictly valid JSON:
{
  "title": "<short helpful heading>",
  "reply": "<clear markdown-free explanation or guidance (3-6 sentences or bullet points)>",
  "nextSteps": ["<actionable step 1>", "<actionable step 2>", "<actionable step 3>"]
}`;
          const { parsed, model } = await callGeminiJson(prompt, 0.35, 900);
          if (parsed && parsed.reply) {
            return sendJson(res, 200, {
              success: true,
              provider: 'gemini',
              model,
              title: parsed.title || `${roadmapKey} · Level ${level} AI Guide`,
              reply: parsed.reply,
              nextSteps: Array.isArray(parsed.nextSteps) ? parsed.nextSteps.slice(0, 4) : []
            });
          }
        } catch (aiErr) {
          // Fall back cleanly to context-aware local assistant
        }
      }

      // Context-aware local assistant fallback (strictly scoped to roadmapKey + level)
      const firstTopic = topics[0] || levelTitle;
      const nextTopic = remainingTopics[0] || topics[topics.length - 1] || levelTitle;
      const projName = (miniProjects[0] && miniProjects[0].title) ? miniProjects[0].title : `${levelTitle} Mini Project`;

      let title = `${roadmapKey} · Level ${level} Assistant`;
      let reply = '';
      let nextSteps = [];

      if (actionType === 'what_first') {
        title = `Start Here in Level ${level}: ${levelTitle}`;
        reply = `For the ${roadmapKey} roadmap (Level ${level}: ${levelTitle}), start with "${firstTopic}" before moving to advanced topics. Mastering this foundation makes the remaining ${Math.max(0, topics.length - 1)} topics in this level much easier to connect.`;
        nextSteps = [
          `Study "${firstTopic}" first and check it off in Section A.`,
          topics[1] ? `Next, move on to "${topics[1]}".` : `Review the recommended learning order in Section B.`,
          `Try a small coding drill or MCQ before attempting the Level ${level} Assessment.`
        ];
      } else if (actionType === 'what_next') {
        title = `Recommended Next Step (${completedTopics.length}/${topics.length} Done)`;
        if (remainingTopics.length > 0) {
          reply = `Great progress on ${roadmapKey} Level ${level}! You have completed ${completedTopics.length} of ${topics.length} topics. Your best next topic to study is "${nextTopic}", followed by ${remainingTopics[1] ? '"' + remainingTopics[1] + '"' : 'the Level Assessment'}.`;
          nextSteps = remainingTopics.slice(0, 3).map((t, i) => `${i + 1}. Study & check off: ${t}`);
        } else {
          reply = `You have checked off all ${topics.length} topics in Level ${level} (${levelTitle})! Complete the "${projName}" mini-project if you haven't yet, then take the Level ${level} Assessment (60%+ required) to unlock Level ${level + 1}.`;
          nextSteps = [`Verify mini-project: ${projName}`, `Pass the Level ${level} Assessment to unlock Level ${level + 1}`];
        }
      } else if (actionType === 'resources') {
        title = `Best Resources for ${levelTitle}`;
        const resNames = resources.map(r => `${r.title} (${r.type})`).join(', ');
        reply = `For ${roadmapKey} Level ${level} (${levelTitle}), focus on hands-on documentation and structured notes: ${resNames || 'official documentation and ASPIREX notes'}. Pair each topic with immediate practice rather than passive reading.`;
        nextSteps = resources.slice(0, 3).map(r => `Open ${r.type}: ${r.title}`);
      } else if (actionType === 'practice') {
        title = `Practice Plan for ${levelTitle}`;
        reply = `To solidify "${nextTopic}" in ${roadmapKey} Level ${level}, spend 70% of your time writing code or solving problems and 30% reading. Focus on explaining why an approach works, not just memorizing syntax.`;
        nextSteps = [
          `Write a small working example covering "${nextTopic}".`,
          `Test edge cases and review common pitfalls for ${levelTitle}.`,
          `Score 60%+ on the Level ${level} Assessment below.`
        ];
      } else if (actionType === 'mini_project') {
        title = `Recommended Mini Project: ${projName}`;
        const projDesc = (miniProjects[0] && miniProjects[0].desc) ? miniProjects[0].desc : `Apply ${topics.slice(0, 3).join(', ')} in a practical build.`;
        reply = `Build "${projName}" to prove your skills in ${roadmapKey} Level ${level}. Scope: ${projDesc}`;
        nextSteps = [
          `Outline inputs, outputs, and core modules using ${topics[0] || levelTitle}.`,
          `Build an MVP first, then add error handling and a clean README.`,
          `Mark the mini-project completed in Section E.`
        ];
      } else {
        // Custom student question
        const qLower = question.toLowerCase();
        const matchedTopic = topics.find(t => qLower.includes(t.toLowerCase().split(' ')[0])) || nextTopic;
        title = `Answer for ${roadmapKey} · Level ${level}`;
        reply = `In the context of ${roadmapKey} Level ${level} (${levelTitle}), "${question}" connects directly to "${matchedTopic}". Break it down into: (1) core concept and why it is used in ${roadmapKey}, (2) a minimal working example, and (3) common mistakes to avoid when applying "${matchedTopic}".`;
        nextSteps = [
          `Review "${matchedTopic}" in Section A & Section B.`,
          `Practice it inside "${projName}".`,
          `Check your mastery with the Level ${level} Assessment.`
        ];
      }

      return sendJson(res, 200, {
        success: true,
        provider: 'aspirex-context-engine',
        title,
        reply,
        nextSteps
      });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid AI assistant request.' });
    }
  }

  // ── 2. Per-Student Isolated Interview History Endpoints ──
  if (urlPath === '/api/interviews/history' && req.method === 'GET') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      return sendJson(res, 401, { success: false, error: 'Please sign in to view your interview history.' });
    }
    const ownInterviews = db.interviews.filter(item => item.userId === user.id);
    return sendJson(res, 200, { success: true, interviews: ownInterviews });
  }

  if (urlPath === '/api/interviews/save' && req.method === 'POST') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) {
      return sendJson(res, 401, { success: false, error: 'Please sign in to save interview results to your account.' });
    }
    try {
      const body = await readJsonBody(req);
      const details = Array.isArray(body.details) ? body.details : [];
      const evaluated = details.filter(d => d && !d.skipped && Number.isFinite(Number(d.score)));
      if (evaluated.length === 0) {
        return sendJson(res, 400, {
          success: false,
          error: 'Cannot save an empty interview with zero evaluated responses.'
        });
      }

      const avg = fn => Math.round((evaluated.reduce((s, d) => s + Number(fn(d)), 0) / evaluated.length) * 10) / 10;
      const overallScore = avg(d => d.score);
      const percentage = Math.round((overallScore / 10) * 100);

      const record = {
        id: 'int_' + crypto.randomUUID(),
        userId: user.id, // Always bound to authenticated session user
        track: String(body.track || 'Technical Interview'),
        role: String(body.role || body.track || 'Software Engineer'),
        company: body.company ? String(body.company) : '',
        experience: String(body.experience || ''),
        difficulty: String(body.difficulty || ''),
        mode: String(body.mode || 'Text'),
        language: body.language ? String(body.language) : '',
        score: overallScore,
        percentage,
        technicalScore: avg(d => d.technicalScore),
        communicationScore: avg(d => d.communicationScore),
        problemSolvingScore: avg(d => d.problemSolvingScore),
        relevanceScore: avg(d => d.relevanceScore),
        clarityScore: avg(d => d.clarityScore),
        grade: String(body.grade || ''),
        interviewerGender: body.interviewerGender === 'male' ? 'male' : 'female',
        interviewerAvatarId: body.interviewerGender === 'male' ? 'male-professional-v1' : 'female-professional-v1',
        interviewerVoiceId: body.interviewerGender === 'male' ? 'Puck' : 'Kore',
        interviewerPersonality: ['professional', 'friendly', 'strict-corporate'].includes(body.interviewerPersonality)
          ? body.interviewerPersonality
          : 'professional',
        speakingSpeed: Math.min(1.2, Math.max(0.8, Number(body.speakingSpeed) || 1)),
        date: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
        questionsCount: details.length,
        evaluatedCount: evaluated.length,
        durationUsedSec: Math.max(0, Number(body.durationUsedSec) || 0),
        evaluationSource: String(body.evaluationSource || 'gemini'),
        details: details.slice(0, 20)
      };

      db.interviews.unshift(record);
      writeDb(db);
      return sendJson(res, 201, { success: true, record });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: 'Invalid interview record payload.' });
    }
  }

  if (urlPath.startsWith('/api/interviews/') && req.method === 'DELETE') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) return sendJson(res, 401, { success: false, error: 'Authentication required.' });

    const id = decodeURIComponent(urlPath.slice('/api/interviews/'.length));
    const idx = db.interviews.findIndex(item => item.id === id);
    if (idx === -1) return sendJson(res, 404, { success: false, error: 'Interview record not found.' });
    if (db.interviews[idx].userId !== user.id) {
      return sendJson(res, 403, { success: false, error: 'Forbidden: you cannot delete another student\'s record.' });
    }
    db.interviews.splice(idx, 1);
    writeDb(db);
    return sendJson(res, 200, { success: true });
  }

  // ── 3. Real AI Endpoints (Key stays strictly on backend) ──
  if (urlPath === '/api/ai/status' && req.method === 'GET') {
    const voiceCfg = interviewAgent.getProviderConfig(ENV);
    const liveAvatarCfg = getLiveAvatarConfig(ENV);
    return sendJson(res, 200, {
      aiConfigured: Boolean(GEMINI_API_KEY || voiceCfg.openaiConfigured),
      speechConfigured: Boolean(GEMINI_API_KEY || voiceCfg.openaiConfigured),
      geminiConfigured: voiceCfg.geminiConfigured,
      openaiConfigured: voiceCfg.openaiConfigured,
      activeVoiceProvider: voiceCfg.activeVoiceProvider,
      openaiRealtimeModel: voiceCfg.openaiConfigured ? voiceCfg.openaiRealtimeModel : null,
      liveAvatarConfigured: Boolean(liveAvatarCfg.apiKey && (liveAvatarCfg.sandbox || (liveAvatarCfg.avatarIds.female && liveAvatarCfg.avatarIds.male))),
      liveAvatarSandbox: liveAvatarCfg.sandbox,
      provider: voiceCfg.activeVoiceProvider,
      model: GEMINI_API_KEY ? GEMINI_MODELS[0] : (voiceCfg.openaiConfigured ? voiceCfg.openaiRealtimeModel : null)
    });
  }

  // ── 3b. Real-Time Conversational Voice Interview Agent Endpoints ──
  if (urlPath === '/api/interview/liveavatar/options' && req.method === 'GET') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in to load interviewer options.' });

    const config = getLiveAvatarConfig(ENV);
    if (!config.apiKey) {
      return sendJson(res, 503, {
        success: false,
        code: 'LIVEAVATAR_NOT_CONFIGURED',
        error: 'Set LIVEAVATAR_API_KEY and the female/male avatar IDs in your local .env file.'
      });
    }

    try {
      const avatarIds = Object.assign({}, config.avatarIds);
      if (config.sandbox) {
        avatarIds.female = '';
        avatarIds.male = 'dd73ea75-1218-4ef3-92ce-606d5f7fbc0a';
      }

      const avatars = {};
      await Promise.all(['female', 'male'].map(async gender => {
        const avatarId = avatarIds[gender];
        if (!avatarId) return;
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(avatarId)) {
          throw new Error(`LIVEAVATAR_AVATAR_${gender.toUpperCase()} must be a valid avatar UUID.`);
        }
        const avatarResponse = await callLiveAvatarApi(
          'GET',
          `/v1/avatars/${encodeURIComponent(avatarId)}`,
          config.apiKey
        );
        const avatar = avatarResponse && (avatarResponse.avatar || avatarResponse);
        avatars[gender] = {
          id: avatarId,
          name: avatar && avatar.name ? avatar.name : (gender === 'female' ? 'Female AI Interviewer' : 'Male AI Interviewer'),
          previewUrl: avatar && avatar.preview_url ? avatar.preview_url : '',
          defaultVoice: avatar && avatar.default_voice ? avatar.default_voice : null,
          voiceId: config.voiceIds[gender] || (avatar && avatar.default_voice && avatar.default_voice.id) || ''
        };
      }));

      const voiceResponse = await callLiveAvatarApi(
        'GET',
        '/v1/voices?page=1&page_size=100&voice_type=public',
        config.apiKey
      );
      const voices = voiceResponse && Array.isArray(voiceResponse.results)
        ? voiceResponse.results.map(voice => ({
            id: voice.id,
            name: voice.name,
            gender: voice.gender,
            language: voice.language
          }))
        : [];
      return sendJson(res, 200, {
        success: true,
        sandbox: config.sandbox,
        avatars,
        voices
      });
    } catch (err) {
      return sendJson(res, err.statusCode || 502, {
        success: false,
        error: err.message || 'Unable to load LiveAvatar options.'
      });
    }
  }

  if (urlPath === '/api/interview/liveavatar/voice-preview' && req.method === 'GET') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in to preview interviewer voices.' });
    const config = getLiveAvatarConfig(ENV);
    if (!config.apiKey) {
      return sendJson(res, 503, { success: false, error: 'LiveAvatar voice previews require LIVEAVATAR_API_KEY in .env.' });
    }
    const requestedUrl = new URL(req.url || '/', 'http://localhost');
    const voiceId = String(requestedUrl.searchParams.get('voiceId') || '').trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(voiceId)) {
      return sendJson(res, 400, { success: false, error: 'Select a valid LiveAvatar voice to preview.' });
    }
    try {
      const preview = await callLiveAvatarApi(
        'GET',
        `/v1/voices/${encodeURIComponent(voiceId)}/preview`,
        config.apiKey
      );
      if (!preview || typeof preview.audio_base64 !== 'string' || preview.audio_base64.length > 8 * 1024 * 1024) {
        return sendJson(res, 502, { success: false, error: 'LiveAvatar did not return a playable voice preview.' });
      }
      return sendJson(res, 200, { success: true, audio: preview.audio_base64, mimeType: 'audio/mpeg' });
    } catch (err) {
      return sendJson(res, err.statusCode || 502, {
        success: false,
        error: err.message || 'Unable to load LiveAvatar voice preview.'
      });
    }
  }

  if (urlPath === '/api/interview/sessions' && req.method === 'POST') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in to start a live AI interview.' });
    if (!interviewAgent.checkRateLimit(`create:${user.id}`, 20, 60 * 1000)) {
      return sendJson(res, 429, { success: false, error: 'Too many interview session requests. Please wait a minute.' });
    }
    try {
      const body = await readJsonBody(req);
      const { session, greetingText } = interviewAgent.createInterviewSession(user, body || {}, ENV);
      db.interviewSessions[session.id] = session;
      interviewModels.pruneUserInterviewData(db, user.id, 40);
      writeDb(db);
      return sendJson(res, 201, {
        success: true,
        sessionId: session.id,
        greetingText,
        sessionState: interviewAgent.getClientSafeSessionState(session)
      });
    } catch (err) {
      return sendJson(res, err.statusCode || 400, { success: false, error: err.message || 'Unable to create interview session.' });
    }
  }

  if (urlPath === '/api/interview/realtime-token' && req.method === 'POST') {
    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) return sendJson(res, 401, { success: false, error: 'Authentication required.' });
    if (!interviewAgent.checkRateLimit(`rt:${user.id}`, 15, 60 * 1000)) {
      return sendJson(res, 429, { success: false, error: 'Rate limit exceeded for realtime voice sessions.' });
    }
    try {
      const body = await readJsonBody(req);
      const sessionId = String(body && body.sessionId || '').trim();
      const session = db.interviewSessions[sessionId];
      if (!session) return sendJson(res, 404, { success: false, error: 'Interview session not found.' });
      if (session.userId !== user.id) return sendJson(res, 403, { success: false, error: 'Forbidden.' });
      if (session.status === 'ended') return sendJson(res, 400, { success: false, error: 'Interview session has ended.' });

      const tokenData = await interviewAgent.createOpenAIRealtimeSession(ENV, session);
      return sendJson(res, 200, { success: true, ...tokenData });
    } catch (err) {
      return sendJson(res, err.statusCode || 503, {
        success: false,
        code: err.code || 'REALTIME_UNAVAILABLE',
        error: err.message || 'Realtime WebRTC voice session unavailable.'
      });
    }
  }

  if (urlPath.startsWith('/api/interview/sessions/')) {
    const rest = urlPath.slice('/api/interview/sessions/'.length);
    const parts = rest.split('/').filter(Boolean);
    const sessionId = decodeURIComponent(parts[0] || '');
    const action = parts[1] || '';

    const db = readDb();
    const user = getAuthenticatedUser(req, db);
    if (!user) return sendJson(res, 401, { success: false, error: 'Authentication required.' });

    const session = db.interviewSessions[sessionId];
    if (!session) return sendJson(res, 404, { success: false, error: 'Interview session not found.' });
    if (session.userId !== user.id) return sendJson(res, 403, { success: false, error: 'Forbidden: you do not own this interview session.' });

    if (!action && req.method === 'GET') {
      return sendJson(res, 200, {
        success: true,
        sessionState: interviewAgent.getClientSafeSessionState(session)
      });
    }

    if (action === 'liveavatar-token' && req.method === 'POST') {
      if (!interviewAgent.checkRateLimit(`liveavatar:${user.id}`, 10, 60 * 1000)) {
        return sendJson(res, 429, { success: false, error: 'Too many avatar session requests. Please wait a minute.' });
      }
      const config = getLiveAvatarConfig(ENV);
      if (!config.apiKey) {
        return sendJson(res, 503, {
          success: false,
          code: 'LIVEAVATAR_NOT_CONFIGURED',
          error: 'LiveAvatar is not configured. Add LIVEAVATAR_API_KEY and avatar IDs to .env.'
        });
      }
      if (session.status === 'ended') {
        return sendJson(res, 400, { success: false, error: 'Interview session has ended.' });
      }
      try {
        const gender = session.avatar.interviewerGender;
        const avatarId = config.sandbox
          ? (gender === 'male' ? 'dd73ea75-1218-4ef3-92ce-606d5f7fbc0a' : '')
          : config.avatarIds[gender];
        if (!avatarId) {
          const error = config.sandbox
            ? new Error('LiveAvatar Sandbox only provides the Wayne male avatar. Set LIVEAVATAR_SANDBOX=false and configure both production avatar IDs to use a female interviewer.')
            : new Error(`Configure LIVEAVATAR_AVATAR_${gender.toUpperCase()} in .env to use this interviewer.`);
          error.statusCode = 503;
          throw error;
        }

        const spokenLanguage = String(session.spokenLanguage || 'en').toLowerCase();
        const avatarPersona = { language: spokenLanguage };
        const requestedVoiceId = String(session.avatar.liveAvatarVoiceId || config.voiceIds[gender] || '').trim();
        if (requestedVoiceId) {
          if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedVoiceId)) {
            const error = new Error('The selected LiveAvatar voice ID is invalid.');
            error.statusCode = 400;
            throw error;
          }
          avatarPersona.voice_id = requestedVoiceId;
        }
        const tokenData = await callLiveAvatarApi('POST', '/v1/sessions/token', config.apiKey, {
          mode: 'FULL',
          avatar_id: avatarId,
          is_sandbox: config.sandbox,
          interactivity_type: 'PUSH_TO_TALK',
          avatar_persona: avatarPersona
        });
        if (!tokenData || typeof tokenData.session_token !== 'string' || !tokenData.session_token) {
          const error = new Error('LiveAvatar did not return a session token.');
          error.statusCode = 502;
          throw error;
        }
        session.liveAvatarAvatarId = avatarId;
        session.updatedAt = new Date().toISOString();
        db.interviewSessions[session.id] = session;
        writeDb(db);
        return sendJson(res, 200, {
          success: true,
          sessionToken: tokenData.session_token,
          avatarId,
          sandbox: config.sandbox
        });
      } catch (err) {
        return sendJson(res, err.statusCode || 502, {
          success: false,
          code: err.code || 'LIVEAVATAR_SESSION_FAILED',
          error: err.message || 'Unable to create a LiveAvatar session token.'
        });
      }
    }

    if (action === 'liveavatar-register' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req, 16 * 1024);
        const providerSessionId = String(body && body.providerSessionId || '').trim();
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(providerSessionId)) {
          return sendJson(res, 400, { success: false, error: 'LiveAvatar returned an invalid session ID.' });
        }
        if (session.status === 'ended') {
          return sendJson(res, 400, { success: false, error: 'Interview session has ended.' });
        }
        session.liveAvatarSessionId = providerSessionId;
        session.updatedAt = new Date().toISOString();
        db.interviewSessions[session.id] = session;
        writeDb(db);
        return sendJson(res, 200, { success: true });
      } catch (err) {
        return sendJson(res, 400, { success: false, error: 'Invalid LiveAvatar registration request.' });
      }
    }

    if (action === 'liveavatar-stop' && req.method === 'POST') {
      try {
        await stopLiveAvatarSession(session);
        session.updatedAt = new Date().toISOString();
        db.interviewSessions[session.id] = session;
        writeDb(db);
        return sendJson(res, 200, { success: true });
      } catch (err) {
        return sendJson(res, err.statusCode || 502, {
          success: false,
          error: err.message || 'Unable to stop the LiveAvatar session.'
        });
      }
    }

    if (action === 'turn' && req.method === 'POST') {
      if (!interviewAgent.checkRateLimit(`turn:${user.id}`, 45, 60 * 1000)) {
        return sendJson(res, 429, { success: false, error: 'Rate limit exceeded. Please pause briefly before speaking again.' });
      }
      try {
        const body = await readJsonBody(req);
        const result = await interviewAgent.processCandidateTurn(session, body || {}, callGeminiJson, ENV, db);
        let savedRecord = null;
        if (result.action === 'conclude' && result.report) {
          savedRecord = saveConversationalSummaryToHistory(db, user, session, result.report);
        }
        db.interviewSessions[session.id] = session;
        writeDb(db);
        return sendJson(res, 200, { success: true, ...result, ...(savedRecord ? { savedRecord } : {}) });
      } catch (err) {
        return sendJson(res, err.statusCode || 500, { success: false, error: err.message || 'Failed to process interview turn.' });
      }
    }

    if (action === 'sync-turn' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const result = await interviewAgent.syncRealtimeTurn(session, body || {}, callGeminiJson, ENV, db);
        db.interviewSessions[session.id] = session;
        writeDb(db);
        return sendJson(res, 200, { success: true, ...result });
      } catch (err) {
        return sendJson(res, err.statusCode || 400, { success: false, error: err.message || 'Failed to sync turn.' });
      }
    }

    if (action === 'repeat' && req.method === 'POST') {
      if (session.status === 'ended') {
        return sendJson(res, 400, { success: false, error: 'Interview session has already ended.' });
      }
      const promptText = session.currentQuestion
        ? `Of course. Here is the question again: ${session.currentQuestion.text}`
        : (session.transcript.find(t => t.type === 'greeting')?.text || 'Are you ready to begin the interview?');
      session.transcript.push({
        id: 'turn_' + crypto.randomUUID(),
        speaker: 'interviewer',
        type: 'repeat',
        text: promptText,
        timestamp: new Date().toISOString()
      });
      session.updatedAt = new Date().toISOString();
      db.interviewSessions[session.id] = session;
      writeDb(db);
      return sendJson(res, 200, {
        success: true,
        spokenText: promptText,
        sessionState: interviewAgent.getClientSafeSessionState(session)
      });
    }

    if (action === 'pause' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        if (session.status !== 'ended') {
          session.status = body && body.paused ? 'paused' : 'active';
          if (Number.isFinite(Number(body && body.remainingSeconds))) {
            session.remainingSeconds = Math.max(0, Number(body.remainingSeconds));
          }
          if (body && body.integrityEvent) {
            session.integrityEvents.push({
              type: String(body.integrityEvent.type || 'tab_hidden'),
              detail: String(body.integrityEvent.detail || ''),
              timestamp: new Date().toISOString()
            });
          }
          session.updatedAt = new Date().toISOString();
          db.interviewSessions[session.id] = session;
          writeDb(db);
        }
        return sendJson(res, 200, { success: true, sessionState: interviewAgent.getClientSafeSessionState(session) });
      } catch (err) {
        return sendJson(res, 400, { success: false, error: 'Invalid pause request.' });
      }
    }

    if (action === 'end' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        if (Number.isFinite(Number(body && body.remainingSeconds))) {
          session.remainingSeconds = Math.max(0, Number(body.remainingSeconds));
        }
        if (body && body.terminatedByProctor) {
          session.terminatedByProctor = true;
          session.terminationReason = String(body.terminationReason || 'Session ended due to switching away from the interview page or opening another website.').slice(0, 240);
          if (!Array.isArray(session.integrityEvents)) session.integrityEvents = [];
          session.integrityEvents.push({
            type: 'proctor_navigation_termination',
            detail: session.terminationReason,
            timestamp: new Date().toISOString()
          });
        }
        let providerCleanupWarning = '';
        try {
          await stopLiveAvatarSession(session);
        } catch (stopError) {
          providerCleanupWarning = stopError.message || 'The LiveAvatar session could not be stopped remotely.';
          console.error('LiveAvatar cleanup failed for interview session:', session.id, providerCleanupWarning);
        }
        const report = session.status === 'ended' && session.report
          ? session.report
          : interviewAgent.finalizeSessionReport(session, db);
        const savedRecord = saveConversationalSummaryToHistory(db, user, session, report);
        db.interviewSessions[session.id] = session;
        writeDb(db);
        return sendJson(res, 200, {
          success: true,
          report,
          savedRecord,
          providerCleanupWarning: providerCleanupWarning || undefined,
          sessionState: interviewAgent.getClientSafeSessionState(session)
        });
      } catch (err) {
        return sendJson(res, 500, { success: false, error: err.message || 'Unable to finalize interview session.' });
      }
    }

    if (action === 'report' && req.method === 'GET') {
      if (session.status !== 'ended' || !session.report) {
        return sendJson(res, 403, { success: false, error: 'Evaluation scores and reports remain hidden until the interview ends.' });
      }
      return sendJson(res, 200, { success: true, report: session.report });
    }
  }

<<<<<<< HEAD
  if (urlPath === '/api/interview/stt/transcribe' && req.method === 'POST') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in to transcribe audio.' });
    if (!SARVAM_API_KEY && !GEMINI_API_KEY) {
      return sendJson(res, 503, { success: false, code: 'NO_STT_KEY', error: 'No server STT key configured; using browser SpeechRecognition fallback.' });
    }
    try {
      const body = await readJsonBody(req, 10 * 1024 * 1024);
      const audioBase64 = String(body.audioBase64 || '').trim();
      const mimeType = String(body.mimeType || 'audio/webm').split(';')[0].trim();
      if (!audioBase64) return sendJson(res, 400, { success: false, error: 'No audio data provided.' });
      if (GEMINI_API_KEY) {
        const apiRes = await callGeminiRest('gemini-2.5-flash', {
          contents: [{ parts: [{ text: 'Transcribe the spoken interview answer into plain English text. Return ONLY the transcription.' }, { inlineData: { mimeType, data: audioBase64 } }] }]
        });
        const transcript = (apiRes && apiRes.candidates && apiRes.candidates[0] && apiRes.candidates[0].content && apiRes.candidates[0].content.parts && apiRes.candidates[0].content.parts.map(p => p.text || '').join(' ').trim()) || '';
        return sendJson(res, 200, { success: true, provider: 'gemini', transcript });
      }
      return sendJson(res, 503, { success: false, code: 'SARVAM_AUDIO_PENDING', error: 'Use browser SpeechRecognition fallback.' });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message || 'STT transcription failed.' });
    }
  }

  if (urlPath === '/api/ai/transcribe' && req.method === 'POST') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) {
      return sendJson(res, 401, { success: false, error: 'Please sign in to transcribe audio.' });
    }
    if (!GEMINI_API_KEY) {
      return sendJson(res, 503, {
        success: false,
        code: 'NO_API_KEY',
        error: 'Server audio transcription requires GEMINI_API_KEY in .env.'
      });
    }
    try {
      const body = await readJsonBody(req, 10 * 1024 * 1024);
      const audioBase64 = String(body.audioBase64 || '').trim();
      const mimeType = String(body.mimeType || 'audio/webm').split(';')[0].trim();
      if (!audioBase64) {
        return sendJson(res, 400, { success: false, error: 'No audio data provided.' });
      }
      const geminiPayload = {
        contents: [{
          parts: [
            { text: 'Transcribe the following spoken interview answer accurately into plain English text. Return ONLY the transcription, with no extra commentary.' },
            { inlineData: { mimeType, data: audioBase64 } }
          ]
        }]
      };
      const apiRes = await callGeminiRest('gemini-2.5-flash', geminiPayload);
      const transcript = (apiRes && apiRes.candidates && apiRes.candidates[0] &&
        apiRes.candidates[0].content && apiRes.candidates[0].content.parts &&
        apiRes.candidates[0].content.parts.map(p => p.text || '').join(' ').trim()) || '';
      return sendJson(res, 200, { success: true, transcript });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message || 'Audio transcription failed.' });
    }
  }

  if ((urlPath === '/api/ai/speech' || urlPath === '/api/tts/speak') && req.method === 'POST') {
=======
  if (urlPath === '/api/ai/speech' && req.method === 'POST') {
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
    const user = getAuthenticatedUser(req, readDb());
    if (!user) {
      return sendJson(res, 401, { success: false, error: 'Please sign in to use the AI interviewer voice.' });
    }
    if (!GEMINI_API_KEY) {
      return sendJson(res, 503, {
        success: false,
        code: 'NO_API_KEY',
        error: 'AI voice generation is not configured. The browser voice will be used instead.'
      });
    }

    try {
      const body = await readJsonBody(req, 32 * 1024);
      const text = String(body.text || '').trim();
<<<<<<< HEAD
      const voice = body.voice === 'Puck' ? 'Puck' : (body.voice === 'Kore' ? 'Kore' : (body.gender === 'male' ? 'Puck' : 'Kore'));
=======
      const voice = body.voice === 'Puck' ? 'Puck' : body.voice === 'Kore' ? 'Kore' : '';
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
      const personality = ['professional', 'friendly', 'strict-corporate'].includes(body.personality)
        ? body.personality
        : 'professional';
      const speed = Math.min(1.2, Math.max(0.8, Number(body.speed) || 1));
      if (!text || text.length > 2000 || !voice) {
        return sendJson(res, 400, { success: false, error: 'Speech text or interviewer voice is invalid.' });
      }

      const styles = {
        professional: 'Speak as a calm, clear and natural professional interviewer. Use measured pacing and deliberate pauses.',
        friendly: 'Speak as a warm, attentive and natural interviewer. Sound welcoming and conversational without being overly casual.',
        'strict-corporate': 'Speak as a composed, concise and formal corporate interviewer. Be direct, measured and respectful.'
      };
      const speech = await generateGeminiSpeech(
        text,
        voice,
        `${styles[personality]} Speak at approximately ${speed.toFixed(1)}x speed.`
      );
      return sendJson(res, 200, { success: true, audio: speech.audio, mimeType: speech.mimeType });
    } catch (error) {
      return sendJson(res, error.statusCode || 502, {
        success: false,
        code: error.code || 'SPEECH_GENERATION_FAILED',
        error: error.message || 'Unable to generate interviewer speech.'
      });
    }
  }

  if (urlPath === '/api/ai/generate-questions' && req.method === 'POST') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in to generate interview questions.' });
    try {
      const data = await readJsonBody(req);
      const track = String(data.track || 'Technical Interview');
      const role = String(data.role || 'Software Engineer');
      const experience = String(data.experience || 'Student / Fresher (0-1 Years)');
      const difficulty = String(data.difficulty || 'Medium');
      const numQuestions = Math.min(7, Math.max(1, parseInt(data.numQuestions, 10) || 3));
      const company = String(data.company || '');
      const language = String(data.language || 'JavaScript');
      const gdFocus = String(data.gdFocus || '');
      const interviewerPersonality = ['professional', 'friendly', 'strict-corporate'].includes(data.interviewerPersonality)
        ? data.interviewerPersonality
        : 'professional';
      const isCoding = track === 'Coding Interview';
      const isGD = track === 'Group Discussion';

      const prompt = `You are an expert technical and campus placement interviewer for ASPIREX.
Generate ${numQuestions} realistic, non-repetitive interview questions tailored to:
- Track: ${track}
- Target Job Role: ${role}
- Experience Level: ${experience}
- Difficulty: ${difficulty}
- Interviewer communication style for the greeting only: ${interviewerPersonality}. Keep questions, difficulty, and assessment fairness unchanged.
${company ? `- Target Company Style: ${company}` : ''}
${isCoding ? `- Coding Language: ${language}` : ''}
${isGD && gdFocus ? `- Group Discussion Theme: ${gdFocus}` : ''}

Return strictly valid JSON with this exact schema:
{
  "greeting": "<A concise 2-sentence realistic welcome from the interviewer introducing this session>",
  "questions": [
    {
      "q": "<clear interview question${isCoding ? ' including input/output expectations and constraints' : ''}>",
      "category": "<topic category>",
      "difficulty": "Easy" | "Medium" | "Hard",
      "hint": "<brief interviewer nudge without giving away the solution>",
      "keywords": ["<keyword1>", "<keyword2>", "<keyword3>", "<keyword4>"],
      "modelAnswer": "<concise 3-4 sentence ideal answer>"${isCoding ? `,
      "starterCode": "<clean starter function signature in ${language}>"` : ''}
    }
  ]
}`;

      const { parsed, model } = await callGeminiJson(prompt, 0.45, 2200);
      if (!parsed || !Array.isArray(parsed.questions) || !parsed.questions.length) {
        return sendJson(res, 502, {
          success: false,
          code: 'INVALID_AI_RESPONSE',
          error: 'AI returned an unexpected question structure. Please retry.'
        });
      }
      return sendJson(res, 200, {
        success: true,
        provider: 'gemini',
        model,
        greeting: parsed.greeting || '',
        questions: parsed.questions.slice(0, numQuestions)
      });
    } catch (err) {
      return sendJson(res, err.statusCode || 502, {
        success: false,
        code: err.code || 'AI_ERROR',
        error: err.message || 'Unable to generate questions right now.'
      });
    }
  }

const INTERVIEW_RAG_KB = [
  {
    id: 'rag-dsa-complexity',
    tracks: ['Technical Interview', 'Coding Interview'],
    tags: ['algorithm', 'complexity', 'time', 'space', 'array', 'tree', 'graph', 'dp', 'hash', 'sort', 'search', 'big-o'],
    title: 'DSA & Complexity Rubric',
    guidance: 'Verify whether the candidate states time and space complexity (Big-O), handles edge cases (empty/null/duplicates), and explains why their chosen data structure fits.'
  },
  {
    id: 'rag-system-design',
    tracks: ['Technical Interview', 'System Design'],
    tags: ['scale', 'database', 'cache', 'load', 'balancer', 'api', 'microservice', 'latency', 'throughput', 'sharding', 'consistency'],
    title: 'System Design & Trade-offs',
    guidance: 'Check for clear requirements clarification, bottleneck identification, data model/API design, caching/scaling strategy, and explicit trade-off discussion (e.g. CAP theorem, SQL vs NoSQL).'
  },
  {
    id: 'rag-behavioral-star',
    tracks: ['HR & Behavioral', 'Group Discussion'],
    tags: ['team', 'conflict', 'challenge', 'leadership', 'project', 'mistake', 'deadline', 'star', 'situation', 'result', 'impact'],
    title: 'STAR Behavioral Framework',
    guidance: 'Evaluate using Situation, Task, Action, and Result. Strong answers quantify impact, own personal contributions ("I" vs "we"), and reflect on lessons learned.'
  },
  {
    id: 'rag-communication-pacing',
    tracks: ['Technical Interview', 'HR & Behavioral', 'Coding Interview', 'Group Discussion'],
    tags: ['explain', 'structure', 'clarity', 'example', 'summary', 'communication', 'role', 'fit'],
    title: 'Communication & Role Fit',
    guidance: 'Assess logical flow (top-down summary first, then details), conciseness without rambling, concrete examples, and alignment with the target role.'
  },
  {
    id: 'rag-coding-quality',
    tracks: ['Coding Interview', 'Technical Interview'],
    tags: ['code', 'function', 'variable', 'loop', 'recursion', 'test', 'bug', 'refactor', 'clean', 'syntax'],
    title: 'Code Quality & Edge Cases',
    guidance: 'Look for readable naming, modular structure, boundary checks, and dry-running through a sample input.'
  }
];

function retrieveRagContext(queryText, track, topK = 3) {
  const tokens = String(queryText || '').toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length > 2);
  const tokenSet = new Set(tokens);
  const scored = INTERVIEW_RAG_KB.map(chunk => {
    let score = chunk.tracks.includes(track) ? 2 : 0;
    for (const tag of chunk.tags) {
      if (tokenSet.has(tag)) score += 1.5;
    }
    return { chunk, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).map(s => s.chunk);
}

  if (urlPath === '/api/ai/evaluate' && req.method === 'POST') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in to evaluate interview responses.' });
    try {
      const data = await readJsonBody(req);
      const isCoding = Boolean(data.isCoding);
      const validation = validateCandidateAnswer({
        question: data.question,
        answer: data.answer,
        code: data.code,
        isCoding
      });

      if (!validation.valid) {
        return sendJson(res, 400, {
          success: false,
          code: 'INVALID_ANSWER',
          error: validation.reason
        });
      }

      const track = String(data.track || data.category || 'Technical Interview');
      const role = String(data.role || 'Software Engineer');
      const experience = String(data.experience || 'Student / Fresher');
      const difficulty = String(data.difficulty || 'Medium');
      const isFollowUp = Boolean(data.isFollowUp);
      const allowFollowUp = data.allowFollowUp !== false && !isFollowUp;

      const ragChunks = retrieveRagContext(`${track} ${data.category || ''} ${data.question || ''} ${data.answer || ''}`, track, 3);
      const ragContextBlock = ragChunks.map((c, i) => `[Ref ${i + 1}: ${c.title}] ${c.guidance}`).join('\n');

      const prompt = `You are a strict, fair, encouraging Senior Interviewer evaluating a candidate's response.
Interview Track: ${track}
Target Role: ${role}
Experience Level: ${experience}
Difficulty: ${difficulty}
Question Category: ${data.category || track}
Question: ${data.question || ''}
Candidate Explanation/Answer:
"""
${String(data.answer || '').slice(0, 4000)}
"""
${isCoding && data.code ? `Candidate Code (${data.language || 'Code'}):\n"""\n${String(data.code).slice(0, 4000)}\n"""` : ''}

Retrieved Reference Rubric (RAG Context):
${ragContextBlock}

Instructions:
1. Evaluate honestly based ONLY on what the candidate actually wrote. Do NOT inflate scores for vague or off-topic replies.
2. Score each of the 5 dimensions on a 1.0 to 10.0 scale (0.5 or 0.1 precision allowed):
   - technicalScore: Technical Knowledge & Accuracy
   - communicationScore: Communication & Structure
   - problemSolvingScore: Problem-Solving & Trade-off Thinking
   - relevanceScore: Answer Relevance to the Question Asked
   - clarityScore: Confidence & Clarity of Expression
3. Compute overall "score" as the weighted average of the 5 dimensions (1.0 - 10.0).
4. Provide 2-3 specific strengths, 2-3 specific weaknesses/gaps, a concise 2-4 sentence suggested ideal answer, 2 concrete improvement recommendations, and ${allowFollowUp ? '1 contextual follow-up question probing a gap, edge case, or deeper detail in their actual response (or null if their answer was already comprehensive).' : 'followUp: null.'}

Return strictly valid JSON:
{
  "score": <number 1-10>,
  "technicalScore": <number 1-10>,
  "communicationScore": <number 1-10>,
  "problemSolvingScore": <number 1-10>,
  "relevanceScore": <number 1-10>,
  "clarityScore": <number 1-10>,
  "strengths": ["<strength 1>", "<strength 2>"],
  "weaknesses": ["<weakness 1>", "<weakness 2>"],
  "idealAnswer": "<suggested ideal answer>",
  "improvementRecommendations": ["<actionable recommendation 1>", "<actionable recommendation 2>"],
  "recommendedTopics": ["<topic1>", "<topic2>"],
  "followUp": ${allowFollowUp ? '"<contextual follow-up question or null>"' : 'null'}
}`;

      const { parsed, model } = await callGeminiJson(prompt, 0.25, 1600);
      if (!parsed || typeof parsed !== 'object') {
        return sendJson(res, 502, {
          success: false,
          code: 'INVALID_AI_RESPONSE',
          error: 'AI evaluation returned malformed data. Please retry.'
        });
      }

      const tech = clampScore(parsed.technicalScore, 5);
      const comm = clampScore(parsed.communicationScore, 5);
      const prob = clampScore(parsed.problemSolvingScore, 5);
      const rel = clampScore(parsed.relevanceScore, 5);
      const clar = clampScore(parsed.clarityScore, 5);
      const computedOverall = Math.round(((tech + comm + prob + rel + clar) / 5) * 10) / 10;

      const evaluation = {
        score: parsed.score != null ? clampScore(parsed.score, computedOverall) : computedOverall,
        technicalScore: tech,
        communicationScore: comm,
        problemSolvingScore: prob,
        relevanceScore: rel,
        clarityScore: clar,
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
        weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.slice(0, 4) : [],
        idealAnswer: String(parsed.idealAnswer || ''),
        improvementRecommendations: Array.isArray(parsed.improvementRecommendations) ? parsed.improvementRecommendations.slice(0, 4) : [],
        recommendedTopics: Array.isArray(parsed.recommendedTopics) ? parsed.recommendedTopics.slice(0, 5) : [],
        ragContextUsed: ragChunks.map(c => ({ id: c.id, title: c.title })),
        followUp: allowFollowUp && parsed.followUp && String(parsed.followUp).toLowerCase() !== 'null'
          ? String(parsed.followUp)
          : null
      };

      return sendJson(res, 200, {
        success: true,
        provider: 'gemini',
        model,
        evaluation
      });
    } catch (err) {
      return sendJson(res, err.statusCode || 502, {
        success: false,
        code: err.code || 'AI_ERROR',
        error: err.message || 'AI evaluation failed. Please retry.'
      });
    }
  }

  if (urlPath === '/api/ai/resume-parse' && req.method === 'POST') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in to analyze your resume.' });
    try {
      const data = await readJsonBody(req);
      if (data.consent !== true) {
        return sendJson(res, 400, {
          success: false,
          code: 'CONSENT_REQUIRED',
          error: 'Explicit student consent is required before processing your resume.'
        });
      }

      let resumeText = String(data.resumeText || '').trim();
      const fileName = String(data.fileName || '').toLowerCase();

      if (!resumeText && data.fileBase64) {
        const buf = Buffer.from(String(data.fileBase64), 'base64');
        if (buf.length > 4 * 1024 * 1024) {
          return sendJson(res, 400, { success: false, error: 'Resume file exceeds 4 MB limit.' });
        }
        if (fileName.endsWith('.docx')) {
          resumeText = extractTextFromDocxBuffer(buf);
        } else if (fileName.endsWith('.pdf')) {
          resumeText = extractTextFromPdfBuffer(buf);
        } else {
          resumeText = buf.toString('utf8');
        }
      }

      resumeText = resumeText.replace(/\0/g, '').trim();
      if (resumeText.length < 60) {
        return sendJson(res, 400, {
          success: false,
          code: 'RESUME_TOO_SHORT',
          error: 'Could not extract enough readable text from your resume (minimum 60 characters). If your PDF is scanned/image-based, please paste your resume text directly.'
        });
      }

      const numQuestions = Math.min(7, Math.max(2, parseInt(data.numQuestions, 10) || 4));
      const role = String(data.role || 'Software Engineer');
      const difficulty = String(data.difficulty || 'Medium');
      const experience = String(data.experience || 'Student / Fresher');
      const interviewerPersonality = ['professional', 'friendly', 'strict-corporate'].includes(data.interviewerPersonality)
        ? data.interviewerPersonality
        : 'professional';

      const prompt = `Analyze this candidate's resume in memory for a ${difficulty} "${role}" interview (${experience} level).
Extract their actual skills and projects, and generate ${numQuestions} specific, grounded interview questions referencing their real projects, tech stack, and architectural choices. Do NOT invent projects not present in the resume.
Use a ${interviewerPersonality} communication style for the greeting only. Keep question difficulty and evaluation fairness unchanged.

Return strictly valid JSON:
{
  "skills": ["<skill1>", "<skill2>"],
  "projects": ["<project1>", "<project2>"],
  "greeting": "<2-sentence personalized greeting referencing one of their projects or skills>",
  "questions": [
    {
      "q": "<tailored interview question referencing their specific skill or project>",
      "category": "Resume / Project Deep Dive",
      "difficulty": "Easy" | "Medium" | "Hard",
      "hint": "<interviewer guidance>",
      "keywords": ["<keyword1>", "<keyword2>", "<keyword3>"],
      "modelAnswer": "<concise strong model response framework>"
    }
  ]
}

Resume Content:
"""
${resumeText.slice(0, 6000)}
"""`;

      const { parsed, model } = await callGeminiJson(prompt, 0.35, 2200);
      if (!parsed || !Array.isArray(parsed.questions) || !parsed.questions.length) {
        return sendJson(res, 502, {
          success: false,
          code: 'INVALID_AI_RESPONSE',
          error: 'Could not extract structured questions from resume. Please retry.'
        });
      }

      return sendJson(res, 200, {
        success: true,
        provider: 'gemini',
        model,
        skills: Array.isArray(parsed.skills) ? parsed.skills.slice(0, 12) : [],
        projects: Array.isArray(parsed.projects) ? parsed.projects.slice(0, 6) : [],
        greeting: parsed.greeting || '',
        questions: parsed.questions.slice(0, numQuestions)
      });
    } catch (err) {
      return sendJson(res, err.statusCode || 502, {
        success: false,
        code: err.code || 'AI_ERROR',
        error: err.message || 'Resume analysis failed.'
      });
    }
  }

<<<<<<< HEAD
  // ── 3b. React Interview Studio Compatibility Routes (/api/interview/session/*) ──
  if (urlPath === '/api/interview/session' && req.method === 'POST') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in.' });
    try {
      const body = await readJsonBody(req);
      const db = readDb();
      const id = 'sess_' + crypto.randomUUID();
      const now = new Date().toISOString();
      const session = {
        id,
        userId: user.id,
        targetRole: String(body.targetRole || body.role || 'Software Engineer'),
        questions: Array.isArray(body.questions) ? body.questions : [],
        answers: [],
        status: 'IN_PROGRESS',
        createdAt: now,
        updatedAt: now
      };
      db.interviewSessions = db.interviewSessions || {};
      db.interviewSessions[id] = session;
      writeDb(db);
      return sendJson(res, 200, { success: true, session, questions: session.questions });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message || 'Failed to create session.' });
    }
  }

  const qAnsMatch = urlPath.match(/^\/api\/interview\/question\/([^/]+)\/answer$/);
  if (qAnsMatch && req.method === 'POST') {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in.' });
    try {
      const body = await readJsonBody(req);
      const db = readDb();
      const session = body.sessionId && db.interviewSessions && db.interviewSessions[body.sessionId];
      if (session && session.userId === user.id) {
        session.answers = session.answers || [];
        session.answers.push({
          questionId: qAnsMatch[1],
          questionText: String(body.questionText || ''),
          answerText: String(body.answerText || body.transcript || ''),
          skipped: Boolean(body.skipped),
          timestamp: new Date().toISOString()
        });
        session.updatedAt = new Date().toISOString();
        writeDb(db);
      }
      return sendJson(res, 200, { success: true });
    } catch (err) {
      return sendJson(res, 500, { success: false, error: err.message || 'Failed to save answer.' });
    }
  }

  const sessCompleteMatch = urlPath.match(/^\/api\/interview\/session\/([^/]+)\/(complete|analysis)$/);
  if (sessCompleteMatch) {
    const user = getAuthenticatedUser(req, readDb());
    if (!user) return sendJson(res, 401, { success: false, error: 'Please sign in.' });
    const sessId = sessCompleteMatch[1];
    const action = sessCompleteMatch[2];
    const db = readDb();
    const session = db.interviewSessions && db.interviewSessions[sessId];
    if (!session || session.userId !== user.id) {
      return sendJson(res, 404, { success: false, error: 'Interview session not found.' });
    }
    if (action === 'complete' && req.method === 'POST') {
      const answers = Array.isArray(session.answers) ? session.answers : [];
      const stopWords = new Set(['what', 'when', 'where', 'which', 'that', 'this', 'with', 'from', 'have', 'your', 'about', 'would', 'could', 'should', 'tell', 'explain', 'describe', 'how', 'why', 'into', 'they', 'them', 'their']);
      const evaluated = answers.map((a, idx) => {
        const qKeywords = String(a.questionText || '')
          .toLowerCase()
          .split(/[^a-z0-9_+#.-]+/)
          .filter(w => w.length > 3 && !stopWords.has(w));
        const resEval = interviewAgent.evaluateLocally({ text: a.questionText, keywords: qKeywords }, a.answerText, '', session);
        const score = a.skipped ? 0 : Math.round((resEval.overallScore || 0) * 10);
        return {
          questionNumber: idx + 1,
          questionText: a.questionText,
          answerText: a.answerText,
          score,
          feedback: resEval.feedback || ''
        };
      });
      const totalQuestions = Math.max(4, (session.questions && session.questions.length) || 0, evaluated.length);
      const totalScore = evaluated.reduce((s, e) => s + e.score, 0);
      const avgScore = totalQuestions ? Math.round(totalScore / totalQuestions) : 0;
      const report = {
        id: sessId,
        userId: user.id,
        role: session.targetRole,
        overallScore: avgScore,
        questions: evaluated,
        createdAt: session.createdAt,
        completedAt: new Date().toISOString()
      };
      session.status = 'COMPLETED';
      session.report = report;
      db.interviews = db.interviews || [];
      if (!db.interviews.some(i => i.id === sessId)) {
        db.interviews.unshift(report);
      }
      writeDb(db);
      return sendJson(res, 200, { success: true, analysis: report });
    }
    if (action === 'analysis' && req.method === 'GET') {
      return sendJson(res, 200, { success: true, analysis: session.report || null });
    }
  }

  // ── 3c. Admin Authentication, Content CRUD, Uploads & Public Content ──
  if (urlPath.startsWith('/uploads/') && req.method === 'GET') {
    const safeName = path.basename(decodeURIComponent(urlPath.slice('/uploads/'.length)));
    const filePath = path.join(UPLOADS_DIR, safeName);
    if (!filePath.startsWith(UPLOADS_DIR) || !fs.existsSync(filePath)) {
      return sendJson(res, 404, { success: false, error: 'File not found' });
    }
    const ext = path.extname(safeName).toLowerCase();
    const mimeMap = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain' };
    res.statusCode = 200;
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    return fs.createReadStream(filePath).pipe(res);
  }

  if (urlPath === '/api/public/content' && req.method === 'GET') {
    const db = readDb();
    return sendJson(res, 200, {
      success: true,
      courses: (db.courses || []).filter(c => c.published),
      roadmaps: (db.roadmaps || []).filter(r => r.published),
      recordings: (db.recordings || []).filter(r => r.published),
      notes: (db.notes || []).filter(n => n.published),
      categories: db.contentCategories || []
    });
  }

  if (urlPath === '/api/admin/login' && req.method === 'POST') {
    const ip = req.socket.remoteAddress || 'local';
    const rec = adminLoginAttempts.get(ip) || { count: 0, resetAt: Date.now() + 60000 };
    if (Date.now() > rec.resetAt) { rec.count = 0; rec.resetAt = Date.now() + 60000; }
    if (rec.count >= 10) return sendJson(res, 429, { success: false, error: 'Too many login attempts. Please wait a minute.' });
    try {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
        rec.count += 1;
        adminLoginAttempts.set(ip, rec);
        return sendJson(res, 401, { success: false, error: 'Invalid admin username or password.' });
      }
      adminLoginAttempts.delete(ip);
      const db = readDb();
      const token = signToken({ role: 'admin', username, exp: Date.now() + 24 * 60 * 60 * 1000 }, db.secret);
      res.setHeader('Set-Cookie', `ax_admin_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);
      return sendJson(res, 200, { success: true, admin: { username, role: 'admin' } });
    } catch (err) {
      return sendJson(res, 400, { success: false, error: 'Invalid login request.' });
    }
  }

  if (urlPath === '/api/admin/logout' && req.method === 'POST') {
    res.setHeader('Set-Cookie', 'ax_admin_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return sendJson(res, 200, { success: true });
  }

  if (urlPath.startsWith('/api/admin/')) {
    const db = readDb();
    const admin = getAuthenticatedAdmin(req, db);
    if (!admin) return sendJson(res, 401, { success: false, error: 'Admin authentication required.' });

    if (urlPath === '/api/admin/me' && req.method === 'GET') {
      return sendJson(res, 200, { success: true, admin });
    }

    if (urlPath === '/api/admin/stats' && req.method === 'GET') {
      const courses = db.courses || [];
      const roadmaps = db.roadmaps || [];
      const recordings = db.recordings || [];
      const notes = db.notes || [];
      const uploads = db.uploadHistory || [];
      const students = Object.values(db.users || {}).filter(u => u.id !== 'guest');
      return sendJson(res, 200, {
        success: true,
        stats: {
          totalStudents: students.length,
          totalCourses: courses.length,
          publishedCourses: courses.filter(c => c.published).length,
          totalRoadmaps: roadmaps.length,
          publishedRoadmaps: roadmaps.filter(r => r.published).length,
          totalRecordings: recordings.length,
          publishedRecordings: recordings.filter(r => r.published).length,
          totalNotes: notes.length,
          publishedNotes: notes.filter(n => n.published).length,
          totalUploads: uploads.length
        },
        recentUploads: uploads.slice(0, 10)
      });
    }

    if (urlPath === '/api/admin/students' && req.method === 'GET') {
      const students = Object.values(db.users || {}).filter(u => u.id !== 'guest').map(u => ({
        id: u.id, name: u.name, email: u.email, college: u.college || '', createdAt: u.createdAt,
        interviewsCount: (db.interviews || []).filter(i => i.userId === u.id).length
      }));
      return sendJson(res, 200, { success: true, students });
    }

    if (urlPath === '/api/admin/uploads' && req.method === 'GET') {
      return sendJson(res, 200, { success: true, uploads: db.uploadHistory || [] });
    }

    if (urlPath === '/api/admin/upload' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req, 25 * 1024 * 1024);
        const origName = String(body.fileName || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
        const ext = path.extname(origName).toLowerCase();
        const allowed = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.mp4', '.webm', '.txt', '.doc', '.docx']);
        if (!allowed.has(ext)) return sendJson(res, 400, { success: false, error: 'Unsupported file type.' });
        const base64Data = String(body.base64 || '').replace(/^data:[^;]+;base64,/, '');
        if (!base64Data) return sendJson(res, 400, { success: false, error: 'Empty file.' });
        const buf = Buffer.from(base64Data, 'base64');
        const safeName = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, safeName), buf);
        const fileUrl = `http://localhost:${PORT}/uploads/${safeName}`;
        db.uploadHistory = db.uploadHistory || [];
        db.uploadHistory.unshift({ id: 'upl_' + crypto.randomUUID(), originalName: origName, fileName: safeName, fileUrl, size: buf.length, uploadedBy: admin.username, createdAt: new Date().toISOString() });
        writeDb(db);
        return sendJson(res, 200, { success: true, fileUrl, fileName: safeName, originalName: origName, size: buf.length });
      } catch (err) {
        return sendJson(res, 500, { success: false, error: err.message || 'Upload failed.' });
      }
    }

    const colMatch = urlPath.match(/^\/api\/admin\/(courses|roadmaps|recordings|notes|categories)(?:\/([^/]+))?$/);
    if (colMatch) {
      const colKey = colMatch[1] === 'categories' ? 'contentCategories' : colMatch[1];
      const itemId = colMatch[2];
      db[colKey] = db[colKey] || [];
      if (req.method === 'GET' && !itemId) {
        return sendJson(res, 200, { success: true, items: db[colKey] });
      }
      if (req.method === 'POST' && !itemId) {
        const body = await readJsonBody(req);
        const now = new Date().toISOString();
        const item = { ...body, id: `${colKey.slice(0, 3)}_${crypto.randomUUID()}`, published: Boolean(body.published), createdAt: now, updatedAt: now };
        db[colKey].unshift(item);
        writeDb(db);
        return sendJson(res, 201, { success: true, item });
      }
      if (req.method === 'PUT' && itemId) {
        const body = await readJsonBody(req);
        const idx = db[colKey].findIndex(x => x.id === itemId);
        if (idx < 0) return sendJson(res, 404, { success: false, error: 'Item not found.' });
        db[colKey][idx] = { ...db[colKey][idx], ...body, id: itemId, updatedAt: new Date().toISOString() };
        writeDb(db);
        return sendJson(res, 200, { success: true, item: db[colKey][idx] });
      }
      if (req.method === 'DELETE' && itemId) {
        db[colKey] = db[colKey].filter(x => x.id !== itemId);
        writeDb(db);
        return sendJson(res, 200, { success: true });
      }
    }
  }

  // ── 4. API-Only Fallback (Frontend runs separately) ──
  if (urlPath === '/' || urlPath === '') {
    return sendJson(res, 200, {
      success: true,
      service: 'ASPIREX Backend API',
      message: 'Backend API is running. Start the frontend separately on port 4000.'
    });
  }

  return sendJson(res, 404, { success: false, error: 'Not found' });
=======
  // ── 4. Static Asset Serving (Block server/secret files) ──
  const cleanUrl = urlPath;
  let safePath = path.normalize(decodeURIComponent(cleanUrl)).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\' || safePath === '') {
    safePath = 'index.html';
  }
  const relPath = safePath.replace(/^[\/\\]+/, '');
  const lowerRel = relPath.toLowerCase();

  if (
    lowerRel === '.env' ||
    lowerRel === '.env.example' ||
    lowerRel === 'server.js' ||
    lowerRel === 'package.json' ||
    lowerRel === 'supabase_schema.sql' ||
    lowerRel.startsWith('.data') ||
    lowerRel.startsWith('.git')
  ) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'text/plain');
    return res.end('403 - Forbidden');
  }

  const filePath = path.join(FRONTEND_DIR, relPath);
  if (!filePath.startsWith(FRONTEND_DIR)) {
    res.statusCode = 403;
    return res.end('403 - Forbidden');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      if (cleanUrl.includes('favicon')) {
        const favPath = path.join(FRONTEND_DIR, 'assets', 'favicon.svg');
        if (fs.existsSync(favPath)) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'image/svg+xml');
          return fs.createReadStream(favPath).pipe(res);
        }
      }
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end('<h1>404 - File Not Found</h1>');
    }

    const ext = path.extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    if (ext === '.html' || ext === '.css' || ext === '.js') {
      res.setHeader('Cache-Control', 'no-store');
    }
    fs.createReadStream(filePath).pipe(res);
  });
>>>>>>> 58e066d431733391901214cbed3977adcb2b6a68
}

function createAppServer() {
  const srv = http.createServer((req, res) => {
    handleRequest(req, res).catch(err => {
      console.error('Unhandled request error:', err);
      if (!res.headersSent) sendJson(res, 500, { success: false, error: 'Internal server error' });
    });
  });
  srv.on('error', err => {
    console.error(`Port ${PORT} error:`, err.message);
  });
  return srv;
}

if (require.main === module) {
  const server = createAppServer();
  server.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}/`);
  });
}

module.exports = { createAppServer, handleRequest };
