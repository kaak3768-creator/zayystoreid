'use strict';
/**
 * Helper inti: response JSON, error, token pesanan bertanda-tangan, dan klien API KiPay.
 * Semua rahasia (API key, secret) hanya dibaca dari environment variable di server.
 */
const crypto = require('crypto');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

/** Bungkus handler agar error selalu jadi JSON rapi (tanpa membocorkan detail internal). */
function handler(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      console.error('[unhandled]', e && e.stack ? e.stack : e);
      send(res, 500, { error: 'Terjadi kesalahan pada server. Coba lagi sebentar.' });
    }
  };
}

function readStream(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'Permintaan terlalu besar')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** Ambil body mentah (dipakai webhook untuk verifikasi signature). */
async function readRaw(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  return readStream(req);
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const raw = await readRaw(req);
  if (!raw.length) return {};
  try { return JSON.parse(raw.toString('utf8')); }
  catch { throw new HttpError(400, 'Format permintaan tidak valid'); }
}

function query(req) {
  return new URL(req.url, 'http://localhost').searchParams;
}

function requireMethod(req, ...methods) {
  if (!methods.includes(req.method)) throw new HttpError(405, 'Method tidak diizinkan');
}

/* ---------------------------- Token pesanan ---------------------------- */

function secret() {
  if (process.env.ORDER_SECRET) return process.env.ORDER_SECRET;
  // Fallback agar tetap aman bila ORDER_SECRET belum diisi (diturunkan dari API key).
  return crypto.createHash('sha256').update('zayystore|' + (process.env.MIDTRANS_SERVER_KEY || process.env.KIPAY_API_KEY || '')).digest('hex');
}

function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (typeof token !== 'string' || token.length > 10000 || !token.includes('.')) {
    throw new HttpError(400, 'Token pesanan tidak valid');
  }
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(sig || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(400, 'Token pesanan tidak valid');
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); }
  catch { throw new HttpError(400, 'Token pesanan tidak valid'); }
}


/* ------------------- Sesi login, password, kredensial admin ------------------- */

const sessKey = () => crypto.createHash('sha256').update('sess|' + secret()).digest();
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest();
const safeEq = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

/** Sesi stateless bertanda-tangan (7 hari). payload: {e: email, n: nama, r: 'user'|'admin'} */
function signSession(p) {
  const body = Buffer.from(JSON.stringify({ ...p, x: Date.now() + 7 * 86400e3 })).toString('base64url');
  return `${body}.${crypto.createHmac('sha256', sessKey()).update(body).digest('base64url')}`;
}
function getSession(req) {
  const t = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const [body, sig] = t.split('.');
  if (!body || !sig) return null;
  const exp = crypto.createHmac('sha256', sessKey()).update(body).digest('base64url');
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); return p.x > Date.now() ? p : null; }
  catch { return null; }
}
function requireAdmin(req) {
  const s = getSession(req);
  if (!s || s.r !== 'admin') throw new HttpError(401, 'Khusus admin. Silakan login sebagai admin.');
  return s;
}
/** Kredensial admin HANYA dari env ADMIN_EMAIL / ADMIN_PASSWORD. Bila kosong, login admin nonaktif. */
const adminCreds = () => ({
  email: String(process.env.ADMIN_EMAIL || '').toLowerCase(),
  password: process.env.ADMIN_PASSWORD || '',
});
/** Password pengguna disimpan sebagai hash scrypt (bukan teks asli). */
function hashPw(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(String(pw), salt, 32).toString('hex');
}
function checkPw(pw, stored) {
  const [salt, h] = String(stored || '').split(':');
  if (!salt || !h) return false;
  const a = Buffer.from(h, 'hex'), b = crypto.scryptSync(String(pw), salt, 32);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ------------------------------ Klien KiPay ------------------------------ */

/** API key KiPay ada di dalam URL, jadi URL-nya tidak boleh dicatat di log atau dikirim ke browser. */
async function kipayFetch(method, path, body) {
  const key = String(process.env.KIPAY_API_KEY || '').trim();
  if (!key) throw new HttpError(500, 'Pembayaran belum dikonfigurasi (KIPAY_API_KEY belum diisi di Vercel).');
  const base = (process.env.KIPAY_BASE_URL || 'https://api.kipay.biz.id').replace(/\/$/, ''); // env hanya untuk uji lokal
  try {
    return await fetch(`${base}/api/pay/${encodeURIComponent(key)}/transactions${path}`, {
      method,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    console.error('[kipay] network error:', e.name);
    throw new HttpError(502, 'Gagal terhubung ke payment gateway. Coba lagi sebentar.');
  }
}

async function kipay(method, path = '', body) {
  const r = await kipayFetch(method, path, body);
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) {
    console.error('[kipay]', method, '->', r.status, String((data && data.error) || '').slice(0, 200));
    throw new HttpError(502, `Payment gateway menolak permintaan (${r.status}).`);
  }
  return data;
}

/** Waktu KiPay tanpa zona = WIB. */
function kipayTime(s) {
  s = String(s || '').replace(' ', 'T');
  return Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : s + '+07:00');
}

module.exports = {
  HttpError, send, handler, readRaw, readJson, query, requireMethod,
  signToken, verifyToken, kipay, kipayFetch, kipayTime, secret,
  signSession, getSession, requireAdmin, adminCreds, safeEq, hashPw, checkPw,
};
