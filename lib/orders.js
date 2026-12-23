'use strict';
const { midtrans, midtransConfig, HttpError } = require('./core');

const normStatus = (s, fraud) => {
  s = String(s || '').toLowerCase();
  if (s === 'settlement' || (s === 'capture' && String(fraud || 'accept').toLowerCase() === 'accept')) return 'paid';
  if (['expire', 'cancel', 'failure'].includes(s)) return 'expired';
  return 'pending'; // pending, deny (pembeli masih bisa ganti metode), challenge
};

/**
 * Baca status langsung dari Midtrans (server-to-server) dan cocokkan dengan pesanan kita.
 * Status "paid" HANYA dipercaya dari sini, tidak pernah dari browser.
 */
async function loadTransaction(order) {
  const { apiUrl } = midtransConfig();
  const tx = await midtrans('GET', `${apiUrl}/v2/${encodeURIComponent(order.t)}/status`);
  if (tx.status_code === '404') {
    // Belum memilih metode bayar. Lewat batas waktu = kedaluwarsa.
    return { kp: {}, status: Date.now() > order.x ? 'expired' : 'pending' };
  }
  if (tx.order_id !== order.t) throw new HttpError(409, 'Transaksi tidak cocok.');
  const kp = { amount: Number(tx.gross_amount), method: tx.payment_type };
  const status = normStatus(tx.transaction_status, tx.fraud_status);
  if (kp.amount !== Number(order.T)) return { kp, status: 'mismatch' };
  return { kp, status };
}

// order.i = [[id, qty, nama], ...] (nama disimpan saat checkout supaya tetap benar bila produk diubah/dihapus)
function itemsOf(order) {
  return order.i.map(([id, qty, name]) => ({ id, name: name || id, qty }));
}

module.exports = { loadTransaction, itemsOf, normStatus };
