#!/usr/bin/env node
'use strict';
/**
 * Server lokal untuk uji coba TANPA internet/akun Midtrans:  npm run dev   ->  http://localhost:3000
 *  - menyajikan file statis + semua fungsi di /api (mirip Vercel)
 *  - menjalankan MOCK Midtrans (sandbox) & MOCK Redis di port 4010
 *    (QR mock hanya gambar contoh, tidak bisa discan — hanya untuk cek tampilan/alur)
 * Untuk uji dengan Midtrans sungguhan: jalankan dengan `npm run dev:real` (butuh .env.local berisi kunci sandbox Midtrans).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const MOCK = !process.argv.includes('--real');

// .env.local sederhana
for (const f of ['.env.local', '.env']) {
  const p = path.join(ROOT, f);
  if (fs.existsSync(p)) for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

/* ------------------------------ MOCK ------------------------------ */
function startMock() {
  const MOCK_PORT = 4010;
  process.env.MIDTRANS_BASE_URL = `http://localhost:${MOCK_PORT}`;
  process.env.MIDTRANS_SERVER_KEY = 'mock-server-key';
  process.env.MIDTRANS_CLIENT_KEY = 'mock-client-key';
  process.env.MIDTRANS_SIGNATURE_KEY = 'mock-signature-key';
  process.env.MIDTRANS_IS_PRODUCTION = 'false';
  if (!process.env.MOCK_NO_REDIS) process.env.UPSTASH_REDIS_REST_URL = process.env.UPSTASH_REDIS_REST_URL || `http://localhost:${MOCK_PORT}/redis`;
  process.env.UPSTASH_REDIS_REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || 'mock';
  process.env.ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'admin-token-for-local-testing';
  process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@local.test';
  process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'lokal-saja';

  const txs = new Map();
  const kv = new Map(); // string | array
  const exp = new Map();
  async function sendWebhook(tx) {
    const b = { ...tx, signature_key: crypto.createHash('sha512').update(`${tx.order_id}${tx.status_code}${tx.gross_amount}mock-signature-key`).digest('hex') };
    try {
      const r = await fetch(`http://localhost:${PORT}/api/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
      console.log('[mock-midtrans] notifikasi ->', r.status);
    } catch (e) { console.log('[mock-midtrans] notifikasi gagal', e.message); }
  }
  // snap.js palsu: tombol OK = bayar berhasil
  const SNAPJS = "window.snap={pay:(t,c)=>{if(!confirm('SIMULASI: bayar pesanan ini?'))return c.onClose&&c.onClose();fetch('http://localhost:4010/pay/'+t,{method:'POST'}).then(()=>c.onSuccess&&c.onSuccess({}))}};";

  http.createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString();
    const u = new URL(req.url, 'http://x');
    const json = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };

    if (u.pathname === '/redis') { // Upstash REST
      const [c, ...a] = JSON.parse(raw); const k = a[0];
      if (exp.has(k) && exp.get(k) < Date.now()) { kv.delete(k); exp.delete(k); }
      switch (c) {
        case 'GET': return json(200, { result: kv.get(k) ?? null });
        case 'SET': { if (a.includes('NX') && kv.has(k)) return json(200, { result: null }); kv.set(k, a[1]); const i = a.indexOf('EX'); if (i > 0) exp.set(k, Date.now() + a[i + 1] * 1000); return json(200, { result: 'OK' }); }
        case 'DEL': kv.delete(k); return json(200, { result: 1 });
        case 'RPUSH': { const l = kv.get(k) || []; l.push(...a.slice(1)); kv.set(k, l); return json(200, { result: l.length }); }
        case 'LPOP': { const l = kv.get(k) || []; return json(200, { result: l.shift() ?? null }); }
        case 'LPUSH': { const l = kv.get(k) || []; l.unshift(a[1]); kv.set(k, l); return json(200, { result: l.length }); }
        case 'LRANGE': { const l = kv.get(k) || []; return json(200, { result: l.slice(+a[1], +a[2] === -1 ? undefined : +a[2] + 1) }); }
        case 'SADD': { const l = kv.get(k) || []; if (!l.includes(a[1])) l.push(a[1]); kv.set(k, l); return json(200, { result: 1 }); }
        case 'SMEMBERS': return json(200, { result: kv.get(k) || [] });
        case 'MGET': return json(200, { result: a.map((x) => kv.get(x) ?? null) });
        case 'INCRBY': { const v = Number(kv.get(k) ?? 0) + Number(a[1]); kv.set(k, String(v)); return json(200, { result: v }); }
        case 'LLEN': return json(200, { result: (kv.get(k) || []).length });
        default: return json(200, { error: 'unsupported ' + c });
      }
    }

    res.setHeader('Access-Control-Allow-Origin', '*');
    if (u.pathname === '/snap/snap.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(SNAPJS); }
    if (req.method === 'POST' && u.pathname === '/snap/v1/transactions') {
      const b = JSON.parse(raw).transaction_details; const token = crypto.randomBytes(8).toString('hex');
      txs.set(token, b); return json(201, { token, redirect_url: `http://localhost:${PORT}/` });
    }
    let m = u.pathname.match(/^\/pay\/(\w+)$/);
    if (m && txs.has(m[1])) {
      const b = txs.get(m[1]);
      const tx = { status_code: '200', order_id: b.order_id, gross_amount: b.gross_amount.toFixed(2), transaction_status: 'settlement', payment_type: 'qris' };
      txs.set(b.order_id, tx); setTimeout(() => sendWebhook(tx), 100); return json(200, tx);
    }
    m = u.pathname.match(/^\/v2\/([^/]+)\/status$/);
    if (m) return json(200, txs.get(m[1]) || { status_code: '404' });
    json(404, { error: 'not found' });
  }).listen(MOCK_PORT, () => console.log(`[mock] Midtrans + Redis palsu aktif di :${MOCK_PORT}  (mode uji — bukan pembayaran sungguhan)`));
}

if (MOCK) startMock();

/* --------------------------- server utama --------------------------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.webp': 'image/webp' };

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname.startsWith('/api/')) {
    const name = u.pathname.slice(5).replace(/[^a-z0-9-]/gi, '');
    const file = path.join(ROOT, 'api', name + '.js');
    if (!fs.existsSync(file)) { res.statusCode = 404; return res.end('{"error":"not found"}'); }
    const mod = require(file);
    // meniru Vercel: body JSON di-parse otomatis kecuali bodyParser:false
    if (!(mod.config && mod.config.api && mod.config.api.bodyParser === false) && ['POST', 'PUT', 'PATCH'].includes(req.method)) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString();
      try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = raw; }
    }
    return mod(req, res);
  }
  let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
  const f = path.normalize(path.join(ROOT, p));
  const blocked = /^(\/(api|lib|scripts|node_modules)\/|\/\.|\/package|\/vercel|\/README)/;
  if (!f.startsWith(ROOT) || blocked.test(p) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('Not found'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log(`ZayyStore dev  ->  http://localhost:${PORT}${MOCK ? '   (mode MOCK)' : '   (Midtrans sungguhan)'}`));
