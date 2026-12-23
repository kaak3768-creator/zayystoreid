'use strict';
/**
 * Notifikasi Midtrans  ->  https://DOMAIN-KAMU/api/webhook
 * Verifikasi: SHA512(order_id + status_code + gross_amount + SignatureSecretKey)
 * Lalu status dibaca ulang dari API Midtrans sebelum pesanan dipenuhi.
 */
const crypto = require('crypto');
const { handler, readJson } = require('../lib/core');
const { loadTransaction } = require('../lib/orders');
const { fulfill } = require('../lib/fulfill');
const store = require('../lib/store');

function validSignature(b) {
  if (!b || !b.signature_key) return false;
  const got = Buffer.from(String(b.signature_key));
  // Coba Signature Secret Key dulu, lalu Server Key (keduanya rahasia milik toko).
  return [process.env.MIDTRANS_SIGNATURE_KEY, process.env.MIDTRANS_SERVER_KEY]
    .map((k) => String(k || '').trim()).filter(Boolean)
    .some((key) => {
      const expected = Buffer.from(crypto.createHash('sha512').update(`${b.order_id}${b.status_code}${b.gross_amount}${key}`).digest('hex'));
      return expected.length === got.length && crypto.timingSafeEqual(expected, got);
    });
}

const plain = (res, status, text) => { res.statusCode = status; res.setHeader('Content-Type', 'text/plain'); res.end(text); };

module.exports = handler(async (req, res) => {
  if (req.method !== 'POST') return plain(res, 405, 'method not allowed');
  const body = await readJson(req);
  if (!validSignature(body)) {
    // Hanya panjang key yang dicatat, bukan isinya.
    const len = (k) => String(process.env[k] || '').trim().length;
    console.error(`[webhook] signature tidak cocok. panjang SIGNATURE_KEY=${len('MIDTRANS_SIGNATURE_KEY')}, SERVER_KEY=${len('MIDTRANS_SERVER_KEY')}`);
    return plain(res, 401, 'invalid signature');
  }

  // Tanpa database, pesanan dipenuhi saat browser pembeli memeriksa status (api/status).
  if (!store.enabled()) return plain(res, 200, 'ok');

  const order = await store.getJson(`zs:order:${body.order_id}`);
  if (!order) return plain(res, 200, 'ok'); // bukan transaksi toko ini (mis. tombol tes di dashboard)

  const { kp, status } = await loadTransaction(order);
  if (status === 'paid') await fulfill(order, kp);
  plain(res, 200, 'ok');
});
