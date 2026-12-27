'use strict';
const crypto = require('crypto');
const { handler, send, readJson, requireMethod, HttpError, midtrans, midtransConfig, isProduction, signToken, getSession } = require('../lib/core');
const { priceCart, getProducts, pickAddons } = require('../lib/catalog');
const store = require('../lib/store');

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const WA_RE = /^(628\d{7,11}|(?!62)[1-9]\d{7,14})$/;
const USER_RE = /^[A-Za-z0-9_ .]{3,24}$/;

function newOrderId() {
  return 'ZS-' + Date.now().toString(36).toUpperCase().slice(-6) + crypto.randomBytes(2).toString('hex').toUpperCase();
}

// Buat pesanan + transaksi Snap di Midtrans.
module.exports = handler(async (req, res) => {
  requireMethod(req, 'POST');
  const body = await readJson(req);

  const session = getSession(req);
  if (!session) throw new HttpError(401, 'Kamu harus login dulu. Daftar akun / masuk di website, lalu coba bayar lagi.');
  // Sandbox = pembayaran palsu. Di web asli hanya admin yang boleh, supaya produk tidak bisa diambil gratis.
  if (!isProduction() && process.env.VERCEL && session.r !== 'admin') throw new HttpError(403, 'Pembayaran sedang dalam tahap uji coba. Coba lagi nanti.');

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
  const cfg = midtransConfig();
  const now = Date.now();
  // Kode gerai dibayar tunai di kasir, jadi masa berlakunya 24 jam; QRIS 30 menit.
  const toko = ['indomaret', 'alfamart'].includes(body.pay) ? [body.pay] : body.pay === 'store' ? ['indomaret', 'alfamart'] : null;
  const gerai = Boolean(toko);
  const minutes = gerai ? 24 * 60 : 30;
  const expiresAt = now + minutes * 60_000;
  const startTime = new Date(now + 7 * 3600_000).toISOString().slice(0, 19).replace('T', ' ') + ' +0700';
  const snap = await midtrans('POST', cfg.snapUrl, {
    transaction_details: { order_id: orderId, gross_amount: total },
    enabled_payments: toko || ['other_qris'],
    customer_details: { first_name: name, email, phone: '+' + wa },
    expiry: { start_time: startTime, unit: 'minutes', duration: minutes },
    page_expiry: { unit: 'minutes', duration: minutes },
  });
  if (!snap.token) throw new HttpError(502, 'Respons payment gateway tidak lengkap.');
  const mode = isProduction() ? 'live' : 'sandbox';

  const order = {
    v: 1,
    o: orderId,
    t: orderId,
    k: snap.token,
    u: snap.redirect_url,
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
    p: gerai ? 'store' : undefined,
  };

  if (store.enabled()) {
    await Promise.all([ // ditulis bersamaan biar QR cepat muncul
      store.setJson(`zs:order:${order.t}`, order, 365 * 86400),
      store.lpush(`zs:uorders:${order.a}`, order.t), // daftar "Cek Pesanan" milik akun
      store.lpush('zs:orders', order.t), // riwayat untuk Admin Panel
    ]);
  }

  send(res, 200, {
    token: signToken(order),
    orderId,
    mode,
    total,
    amount: total,
    expiresAt,
    payMethod: order.p || 'qris',
    snapToken: snap.token,
    redirectUrl: snap.redirect_url,
    clientKey: cfg.clientKey,
    snapJs: cfg.snapJs,
  });
});
