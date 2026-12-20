'use strict';
const { handler, query, requireMethod, HttpError } = require('../lib/core');
const store = require('../lib/store');

// Sajikan foto produk (disimpan di Redis sebagai data URL). URL berversi sehingga aman di-cache lama.
//  /api/img?id=<produk>&v=<versi>   -> foto sampul
//  /api/img?id=<produk>&g=<kode>    -> foto galeri (kode unik per foto, jadi tidak pernah berubah isinya)
module.exports = handler(async (req, res) => {
  requireMethod(req, 'GET');
  const q = query(req);
  const id = String(q.get('id') || '');
  const g = q.get('g');
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || (g !== null && !/^[a-f0-9]{8}$/.test(g)) || !store.enabled()) throw new HttpError(404, 'Foto tidak ditemukan');
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec((await store.getJson(g ? `zs:gimg:${id}:${g}` : `zs:img:${id}`)) || '');
  if (!m) throw new HttpError(404, 'Foto tidak ditemukan');
  res.statusCode = 200;
  res.setHeader('Content-Type', m[1]);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.end(Buffer.from(m[2], 'base64'));
});
