'use strict';
/** Notifikasi ke channel Discord admin lewat webhook (env DISCORD_WEBHOOK_URL). Gagal kirim tidak mengganggu pembeli. */
const rupiah = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');
// teks dari pengguna: matikan format markdown / link supaya tidak bisa menipu tampilan notif
const safe = (s) => String(s).replace(/[\\`*_~|>\[\]()#]/g, '\\$&').replace(/:\/\//g, ':\u200b//').slice(0, 200);
const waktu = () => new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
const line = (k, v) => `**${k}:** ${v}`;

async function post(title, color, lines) {
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return;
  try {
    const r = await fetch(hook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [{ title, color, description: lines.join('\n').slice(0, 4000) }] }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) console.error('[discord]', r.status);
  } catch (e) { console.error('[discord]', e.message); }
}

const newUser = ({ name, email, total }) => post('👤 Pengguna Baru Daftar', 0x1e90ff, [
  line('Nama', safe(name)), line('Email', safe(email)), line('Waktu', waktu()), line('Total akun', total),
]);

// ID Pesanan lalu satu baris kosong, baru rinciannya
const orderLines = (order, totalLabel, total) => [
  line('ID Pesanan', order.o), '',
  line('Produk', order.i.map(([id, q, n]) => `${safe(n || id)} ×${q}`).join(', ')),
  ...(order.ad ? [line('Tambahan', order.ad.map((x) => safe(x[1])).join(', '))] : []),
  line(totalLabel, total ? rupiah(total) : 'Gratis'),
  line('Pembeli', `${safe(order.n || '-')} (${safe(order.e || '-')})`),
  ...(order.w ? [line('WhatsApp', `+${order.w}`)] : []),
];
const mark = (order) => (order.m === 'sandbox' ? ' (SANDBOX)' : '');

const pendingOrder = (order) => post(`🕒 Transaksi Baru, Menunggu Bayar${mark(order)}`, 0xf2b705, [
  ...orderLines(order, 'Total', order.P || order.T), line('Waktu', waktu()),
]);

const paidOrder = (order, paid, deliveries, oversold) => post(`${order.T ? '✅ Pembayaran Berhasil' : '🎁 Pesanan Gratis Diklaim'}${mark(order)}`, 0x22a85a, [
  ...orderLines(order, 'Total dibayar', paid),
  line('Pengiriman', deliveries.some((d) => d.manual) ? '📦 Manual, perlu kamu kirim' : '⚡ Otomatis'),
  line('Waktu', waktu()),
  ...(oversold && oversold.length ? [line('⚠️ Stok kurang', safe(oversold.join(', ')))] : []),
]);

module.exports = { newUser, pendingOrder, paidOrder };
