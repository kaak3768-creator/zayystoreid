'use strict';
const crypto = require('crypto');
const { handler, send, readJson, requireMethod, HttpError, kipay, kipayTime, signToken, getSession } = require('../lib/core');
const { priceCart, getProducts, pickAddons } = require('../lib/catalog');
const store = require('../lib/store');
const discord = require('../lib/discord');

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const WA_RE = /^(628\d{7,11}|(?!62)[1-9]\d{7,14})$/;
const USER_RE = /^[A-Za-z0-9_ .]{3,24}$/;

function newOrderId() {
  return 'ZS-' + Date.now().toString(36).toUpperCase().slice(-6) + crypto.randomBytes(2).toString('hex').toUpperCase();
}

// Buat pesanan + transaksi QRIS di KiPay.
module.exports = handler(async (req, res) => {
  requireMethod(req, 'POST');
  const body = await readJson(req);

  const session = getSession(req);
  if (!session) throw new HttpError(401, 'Kamu harus login dulu. Daftar akun / masuk di website, lalu coba bayar lagi.');

  const email = String(body.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Email tidak valid.');

  // Nomor WhatsApp: "+<kode negara><nomor>" dari form; tanpa "+" dianggap nomor Indonesia.
  const rawWa = String(body.wa || '').trim();
  let wa = rawWa.replace(/\D/g, '');
  if (wa.startsWith('620')) wa = '62' + wa.slice(3);
  else if (!rawWa.startsWith('+')) {
    if (wa.startsWith('0')) wa = '62' + wa.slice(1);
    else if (wa.startsWith('8')) wa = '62' + wa;
  }
  if (!WA_RE.test(wa)) throw new HttpError(400, 'Nomor WhatsApp tidak valid.');

  const name = String(body.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
  if (name.length < 2) throw new HttpError(400, 'Nama penerima wajib diisi.');

  const products = await getProducts();
  const id = String(body.id || '');
  const cart = priceCart([{ id, qty: 1 }], body.coupon, products, true); // true = cek stok
  const addons = pickAddons(products[id], body.addons);
  const total = cart.total + addons.reduce((s, x) => s + x.price, 0);   // kode promo hanya memotong harga produk

  const orderId = newOrderId();
  const now = Date.now();
  const free = total === 0; // produk gratis: tidak lewat payment gateway (harga dihitung server)
  const tx = free ? { amount: 0, mode: 'live' } : await kipay('POST', '', { amount: total, note: orderId });
  if (!free && (!tx.trx_id || !tx.amount)) throw new HttpError(502, 'Respons payment gateway tidak lengkap.');
  const mode = tx.mode === 'sandbox' ? 'sandbox' : 'live';
  // Sandbox = pembayaran palsu. Di web asli hanya admin yang boleh, supaya produk tidak bisa diambil gratis.
  if (mode === 'sandbox' && process.env.VERCEL && session.r !== 'admin') throw new HttpError(403, 'Pembayaran sedang dalam tahap uji coba. Coba lagi nanti.');
  const expiresAt = kipayTime(tx.expires_at) || now + 30 * 60_000;

  const order = {
    v: 1,
    o: orderId,
    t: orderId,
    r: tx.trx_id,
    f: free ? 1 : undefined,
    P: Number(tx.amount), // nominal yang harus dibayar (termasuk kode unik)
    e: email,
    w: wa,
    n: name,
    ad: addons.length ? addons.map((x) => [x.id, x.name, x.price]) : undefined,
    a: session.e, // email akun yang login (kosong = tamu)
    i: cart.lines.map((l) => [l.id, l.qty, l.name]),
    c: cart.coupon ? cart.coupon.code : undefined,
    s: cart.subtotal,
    d: cart.discount,
    T: total,
    m: mode,
    ts: now,
    x: expiresAt,
  };

  if (store.enabled()) {
    await Promise.all([ // ditulis bersamaan biar QR cepat muncul
      store.setJson(`zs:order:${order.t}`, order, 365 * 86400),
      store.lpush(`zs:uorders:${order.a}`, order.t), // daftar "Cek Pesanan" milik akun
      store.lpush('zs:orders', order.t), // riwayat untuk Admin Panel
      free ? null : store.setJson(`zs:trx:${order.r}`, order.t, 365 * 86400), // untuk webhook
    ]);
  }

  if (!free) await discord.pendingOrder(order);   // pesanan gratis langsung dinotifikasi saat diklaim

  send(res, 200, {
    token: signToken(order),
    orderId,
    mode,
    total,
    amount: order.P,
    free,
    items: cart.lines.map((l) => ({ name: l.name, qty: l.qty })),
    expiresAt,
  });
});
