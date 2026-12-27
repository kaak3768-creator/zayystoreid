'use strict';
const { handler, send, query, requireMethod, verifyToken, requireAdmin, kipay, kipayFetch, HttpError } = require('../lib/core');
const { loadTransaction, itemsOf } = require('../lib/orders');
const { fulfill, manualContact } = require('../lib/fulfill');
const store = require('../lib/store');

// Cek status pembayaran (dipanggil browser tiap beberapa detik). Status diambil dari KiPay, bukan dari browser.
// ?qr=1 = gambar QRIS (lewat server supaya API key tidak terlihat). POST = simulasi bayar sandbox (admin).
module.exports = handler(async (req, res) => {
  requireMethod(req, 'GET', 'POST');
  const order = verifyToken(query(req).get('token'));
  if (req.method === 'POST') {
    requireAdmin(req);
    if (order.m !== 'sandbox' || !order.r) throw new HttpError(400, 'Simulasi hanya untuk pesanan sandbox.');
    await kipay('POST', `/${encodeURIComponent(order.r)}/simulate`);
    return send(res, 200, { ok: true });
  }
  if (query(req).get('qr')) {
    const r = order.r && (await kipayFetch('GET', `/${encodeURIComponent(order.r)}/qr.png`));
    if (!r || !r.ok) throw new HttpError(404, 'QR sudah tidak tersedia.');
    res.statusCode = 200;
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  const { kp, status } = await loadTransaction(order);

  const base = {
    orderId: order.o,
    status,
    mode: order.m,
    email: order.e,
    items: itemsOf(order),
    subtotal: order.s,
    discount: order.d,
    total: order.T,
    amount: Number(kp.amount) || order.P || order.T,
    expiresAt: order.x,
    createdAt: order.ts,
  };

  if (status === 'mismatch') {
    return send(res, 409, { ...base, status: 'error', error: 'Data pembayaran tidak cocok dengan pesanan. Hubungi admin dengan menyebut ID pesanan.' });
  }
  if (status !== 'paid') return send(res, 200, base);

  const result = await fulfill(order, kp);
  if (result.pending) return send(res, 200, { ...base, status: 'processing' });
  send(res, 200, { ...base, deliveries: result.deliveries, contact: manualContact(order, result.deliveries), shipped: store.enabled() ? !!(await store.getJson(`zs:ship:${order.t}`)) : false });
});
