'use strict';
/**
 * Webhook KiPay  ->  https://DOMAIN-KAMU/api/webhook
 * Verifikasi: HMAC-SHA256("{timestamp}.{deliveryId}.{body mentah}") dengan KIPAY_WEBHOOK_SECRET.
 * Lalu status dibaca ulang dari API KiPay sebelum pesanan dipenuhi.
 */
const crypto = require('crypto');
const { handler, readRaw } = require('../lib/core');
const { loadTransaction } = require('../lib/orders');
const { fulfill } = require('../lib/fulfill');
const store = require('../lib/store');

function validSignature(headers, raw) {
  const secret = String(process.env.KIPAY_WEBHOOK_SECRET || '').trim();
  const ts = String(headers['x-webhook-timestamp'] || '');
  const id = String(headers['x-webhook-delivery'] || '');
  const got = Buffer.from(String(headers['x-webhook-signature'] || ''));
  if (!secret || !ts || !id) return false;
  const t = /^\d+$/.test(ts) ? Number(ts) * (ts.length > 11 ? 1 : 1000) : Date.parse(ts);
  if (!(Math.abs(Date.now() - t) < 5 * 60_000)) return false;
  const want = Buffer.from('sha256=' + crypto.createHmac('sha256', secret).update(`${ts}.${id}.`).update(raw).digest('hex'));
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const plain = (res, status, text) => { res.statusCode = status; res.setHeader('Content-Type', 'text/plain'); res.end(text); };

module.exports = handler(async (req, res) => {
  if (req.method !== 'POST') return plain(res, 405, 'method not allowed');
  // Baca stream langsung (jangan sentuh req.body) supaya byte-nya persis seperti yang ditandatangani.
  const raw = req.readableEnded ? await readRaw(req) : await new Promise((ok, no) => {
    const c = []; req.on('data', (x) => c.push(x)); req.on('end', () => ok(Buffer.concat(c))); req.on('error', no);
  });
  if (raw.length > 100000 || !validSignature(req.headers, raw)) {
    console.error('[webhook] signature tidak cocok atau kedaluwarsa');
    return plain(res, 401, 'invalid signature');
  }
  let body = {};
  try { body = JSON.parse(raw.toString('utf8')); } catch { return plain(res, 400, 'bad json'); }

  // Tanpa database, pesanan dipenuhi saat browser pembeli memeriksa status (api/status).
  const trx = body.transaction && body.transaction.trx_id;
  if (body.event !== 'transaction.paid' || !trx || !store.enabled()) return plain(res, 200, 'ok');

  const t = await store.getJson(`zs:trx:${trx}`);
  const order = t && (await store.getJson(`zs:order:${t}`));
  if (!order) return plain(res, 200, 'ok'); // bukan transaksi toko ini

  const { kp, status } = await loadTransaction(order);
  if (status === 'paid') await fulfill(order, kp);
  plain(res, 200, 'ok');
});

module.exports.config = { api: { bodyParser: false } };
