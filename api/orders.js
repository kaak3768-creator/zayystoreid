'use strict';
const { handler, send, requireMethod, getSession, signToken, readJson, HttpError } = require('../lib/core');
const { getProducts } = require('../lib/catalog');
const store = require('../lib/store');

// Daftar pesanan milik akun yang sedang login (muncul di perangkat mana pun).
module.exports = handler(async (req, res) => {
  requireMethod(req, 'GET', 'POST');
  const session = getSession(req);
  if (!session) throw new HttpError(401, 'Silakan login dulu.');
  // POST = hapus dari riwayat akun ini saja; data pesanan tetap ada untuk admin & pembayaran
  // akun yang sudah dihapus admin tidak boleh memakai sesi lamanya
  if (session && session.r === 'user' && store.enabled() && !(await store.getJson(`zs:user:${session.e}`))) throw new HttpError(401, 'Akun tidak ditemukan.');
  if (req.method === 'POST') {
    const { orderId } = await readJson(req);
    if (typeof orderId !== 'string' || !/^[\w-]{1,64}$/.test(orderId)) throw new HttpError(400, 'ID pesanan tidak valid.');
    if (!store.enabled()) throw new HttpError(503, 'Penyimpanan belum aktif.');
    await store.sadd(`zs:uhide:${session.e}`, orderId);
    return send(res, 200, { ok: true });
  }
  if (!store.enabled()) return send(res, 200, { orders: [] });
  // indeks per akun + pesanan lama (sebelum indeks ada) dari riwayat toko
  const [mine, recent, hidden] = await Promise.all([
    store.lrange(`zs:uorders:${session.e}`, 0, 99), store.lrange('zs:orders', 0, 499), store.smembers(`zs:uhide:${session.e}`),
  ]);
  const gone = new Set(hidden);
  const ids = [...new Set([...mine, ...recent])];
  const all = ids.length ? await store.mget(ids.map((t) => `zs:order:${t}`)) : [];
  const own = all.filter((o) => o && o.a === session.e && !gone.has(o.o)).sort((x, y) => y.ts - x.ts).slice(0, 50);
  const [done, ship, P] = await Promise.all([
    store.mget(own.map((o) => `zs:done:${o.t}`)), store.mget(own.map((o) => `zs:ship:${o.t}`)), getProducts(),
  ]);
  send(res, 200, {
    orders: own.map((o, i) => {
      const d = done[i], p = P[o.i[0][0]];
      const manual = !!(d && (d.deliveries || []).some((x) => x.manual));
      return {
        orderId: o.o, token: signToken(o), ts: o.ts, total: o.T, name: o.n || null,
        productId: p ? p.id : null, img: p && p.img ? `/api/img?id=${p.id}&v=${p.img}` : null,
        items: o.i.map(([, q, n]) => `${n} ×${q}`), addons: (o.ad || []).map((x) => x[1]),
        status: d ? (manual && !ship[i] ? 'process' : 'done') : o.x < Date.now() ? 'expired' : 'pending',
      };
    }),
  });
});
