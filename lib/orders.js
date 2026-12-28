'use strict';
const { kipay, HttpError } = require('./core');
const store = require('./store');

const normStatus = (s) => {
  s = String(s || '').toLowerCase();
  if (s === 'paid') return 'paid';
  if (s === 'expired' || s === 'cancelled') return 'expired';
  return 'pending';
};

/**
 * Baca status langsung dari KiPay (server-to-server) dan cocokkan dengan pesanan kita.
 * Status "paid" HANYA dipercaya dari sini, tidak pernah dari browser.
 */
async function loadTransaction(order) {
  // Sudah pernah lunas & dipenuhi (termasuk pesanan lama sebelum pindah ke KiPay).
  if (store.enabled() && (await store.getJson(`zs:done:${order.t}`))) return { kp: { amount: order.P || order.T }, status: 'paid' };
  if (order.f) return { kp: { amount: 0 }, status: 'paid' }; // gratis (token bertanda tangan server)
  if (!order.r) return { kp: {}, status: 'expired' }; // pesanan lama yang tidak jadi dibayar
  const tx = await kipay('GET', `/${encodeURIComponent(order.r)}`);
  if (tx.trx_id !== order.r) throw new HttpError(409, 'Transaksi tidak cocok.');
  const kp = { amount: Number(tx.amount) };
  if (Number(tx.requested_amount) !== Number(order.T)) return { kp, status: 'mismatch' };
  return { kp, status: normStatus(tx.status) };
}

// order.i = [[id, qty, nama], ...] (nama disimpan saat checkout supaya tetap benar bila produk diubah/dihapus)
function itemsOf(order) {
  return order.i.map(([id, qty, name]) => ({ id, name: name || id, qty }));
}

module.exports = { loadTransaction, itemsOf, normStatus };
