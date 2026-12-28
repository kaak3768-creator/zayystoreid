'use strict';
/**
 * Pemenuhan pesanan otomatis (idempotent: aman dipanggil berkali-kali oleh webhook & polling status).
 *  - Mode Redis  : hasil disimpan, email & notifikasi admin dikirim sekali.
 *  - Mode tanpa DB: pembeli menerima pesan pengiriman (tanpa email).
 */
const store = require('./store');
const { getProducts, DEFAULT_DELIVERY, CONTACT } = require('./catalog');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupiah = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function buildDeliveries(order, P) {
  return order.i.map(([id, qty, name]) => {
    const p = P[id];
    // Produk OTOMATIS: teks dari Admin Panel langsung dikirim ke pembeli (layar + email).
    if (p && p.type === 'auto' && p.autoText) return { productId: id, name: name || id, qty, title: name || id, message: p.autoText, codes: [], manual: false };
    // Produk MANUAL: pembeli diarahkan chat admin (WhatsApp / Discord).
    return { productId: id, name: name || id, qty, title: name || id, message: (p && p.delivery) || DEFAULT_DELIVERY, codes: [], manual: true };
  });
}

/**
 * @param order  payload token pesanan (o, t, e, u, i, T, ...)
 * @param kp     data transaksi dari KiPay (sudah diverifikasi status === 'paid')
 * @returns {{ deliveries: Array, pending?: boolean }}
 * Idempotent: aman dipanggil berkali-kali oleh webhook & polling status.
 */
async function fulfill(order, kp) {
  if (!store.enabled()) return { deliveries: await buildDeliveries(order, await getProducts()) };

  const doneKey = `zs:done:${order.t}`;
  const existing = await store.getJson(doneKey);
  if (existing) return { deliveries: existing.deliveries };

  const lockKey = `zs:lock:${order.t}`;
  if (!(await store.lock(lockKey, 60))) {
    for (let i = 0; i < 8; i++) {
      await sleep(400);
      const d = await store.getJson(doneKey);
      if (d) return { deliveries: d.deliveries };
    }
    return { pending: true, deliveries: [] };
  }

  try {
    const again = await store.getJson(doneKey);
    if (again) return { deliveries: again.deliveries };

    const P = await getProducts();
    const deliveries = await buildDeliveries(order, P);
    await store.setJson(doneKey, { deliveries, paidAt: Date.now(), orderId: order.o, email: order.e });
    const oversold = await takeStock(order, P).catch((e) => { console.error('[stock]', e.message); return []; });
    await notify(order, kp, deliveries, oversold).catch((e) => console.error('[notify]', e.message));
    return { deliveries };
  } finally {
    await store.unlock(lockKey).catch(() => {});
  }
}

/** Kurangi stok produk yang punya stok (sekali per pesanan, di dalam lock). Mengembalikan daftar yang kelebihan jual. */
async function takeStock(order, P) {
  const over = [];
  for (const [id, qty, name] of order.i) {
    if (!P[id] || P[id].stock == null) continue;
    const key = `zs:stock:${id}`;
    const left = await store.incrby(key, -qty);
    if (left < 0) { await store.setNum(key, 0); over.push(`${name || id} (kurang ${-left})`); }
  }
  return over;
}

/** Tombol chat admin untuk produk manual (null bila tidak ada produk manual). */
function manualContact(order, deliveries) {
  const man = deliveries.filter((d) => d.manual);
  if (!man.length) return null;
  const msg = `Halo admin ZayyStore, saya sudah ${order.T ? 'membayar' : 'memesan'}.\nID Pesanan: ${order.o}${order.n ? `\nNama: ${order.n}` : ''}${order.ad ? `\nTambahan: ${order.ad.map((x) => x[1]).join(', ')}` : ''}\nProduk: ${man.map((d) => `${d.name} ×${d.qty}`).join(', ')}`;
  return { wa: `https://wa.me/${CONTACT.wa}?text=${encodeURIComponent(msg)}`, discord: CONTACT.discord };
}

function contactHtml(order, deliveries) {
  const c = manualContact(order, deliveries);
  if (!c) return '';
  return `<p style="font-size:14px;color:#455873;margin:14px 0 6px">Untuk produk yang diproses manual, hubungi admin dulu (sebut ID pesanan):</p><p style="margin:0"><a href="${esc(c.wa)}" style="display:inline-block;background:#25d366;color:#fff;text-decoration:none;font-weight:700;border-radius:10px;padding:10px 16px;margin:4px 6px 4px 0">Chat WhatsApp</a><a href="${esc(c.discord)}" style="display:inline-block;background:#5865f2;color:#fff;text-decoration:none;font-weight:700;border-radius:10px;padding:10px 16px;margin:4px 0">Buka Discord</a></p>`;
}

/* ------------------------------ Notifikasi ------------------------------ */

async function notify(order, kp, deliveries, oversold) {
  const rs = await Promise.allSettled([sendEmail(order, deliveries), sendDiscord(order, kp, deliveries, oversold)]);
  rs.forEach((x, i) => { if (x.status === 'rejected') console.error(`[notify:${i ? 'discord' : 'email'}] ${order.o}:`, x.reason && x.reason.message); });
}

/* Rincian harga di bawah nama produk (toko ini 1 produk per pesanan). */
function priceRows(order, qty) {
  const free = !order.T;
  const fee = !free && order.P > order.T ? order.P - order.T : 0;
  const row = (a, b, color = '#142744') => `<tr><td style="padding:5px 0;font-size:13px;color:#71809a">${a}</td><td align="right" style="padding:5px 0;font-size:13px;font-weight:700;color:${color}">${b}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;border-top:1px dashed #cfe0f7">
    ${row('Harga', free ? 'Gratis' : rupiah(order.s))}${row('Jumlah', `× ${qty}`)}
    ${(order.ad || []).map((x) => row(esc(x[1]), `+${rupiah(x[2])}`)).join('')}
    ${order.d ? row(`Diskon${order.c ? ` (${esc(order.c)})` : ''}`, `-${rupiah(order.d)}`, '#15924a') : ''}
    ${fee ? row('Biaya admin', `+${rupiah(fee)}`) : ''}
    <tr><td style="border-top:1px solid #cfe0f7;padding-top:10px;font-size:14px;font-weight:800;color:#142744">Total</td><td align="right" style="border-top:1px solid #cfe0f7;padding-top:10px;font-size:20px;font-weight:800;color:${free ? '#15924a' : '#0a63c9'}">${free ? 'GRATIS' : rupiah(order.T + fee)}</td></tr>
  </table>`;
}

function deliveryHtml(order, deliveries) {
  return deliveries.map((d) => {
    const url = (/https?:\/\/[^\s<>"']+/.exec(d.message) || [])[0];
    const btn = url ? `<p style="margin:14px 0 2px;text-align:center"><a href="${esc(url)}" style="display:block;background:#0a7be0;color:#fff;text-decoration:none;font-weight:800;font-size:15px;border-radius:12px;padding:14px">${/drive\.google|mediafire|\.zip/i.test(url) ? '&#11015;&nbsp; Download Sekarang' : 'Buka Link'}</a></p>` : '';
    return `
    <div style="border:1px solid #cfe0f7;border-radius:14px;padding:18px;margin:14px 0;background:#f7fbff">
      <div style="font-weight:800;font-size:16px;color:#142744">${esc(d.title)}</div>
      ${deliveries.length === 1 ? priceRows(order, d.qty) : `<div style="color:#71809a;font-size:13px">× ${d.qty}</div>`}
      <div style="background:#fff;border:1px solid #e1e8f2;border-radius:10px;padding:12px 14px;margin-top:14px;color:#455873;font-size:14px;line-height:1.6;white-space:pre-wrap;word-break:break-word">${esc(d.message)}</div>
      ${btn}
      ${d.codes.map((c) => `<pre style="background:#eaf4ff;border-radius:8px;padding:10px 12px;margin:6px 0;font-size:13px;white-space:pre-wrap;word-break:break-all">${esc(c)}</pre>`).join('')}
    </div>`;
  }).join('');
}

function emailHtml(order, deliveries) {
  const date = new Date(order.ts).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const info = (a, b) => `<tr><td style="padding:3px 0;font-size:13px;color:#71809a">${a}</td><td align="right" style="padding:3px 0;font-size:13px;font-weight:700;color:#142744">${b}</td></tr>`;
  return `
  <div style="background:#eef5fd;padding:20px 10px;font-family:Inter,Arial,sans-serif;color:#142744">
    <div style="max-width:560px;margin:auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid #d5e6fa">
      <div style="background-color:#0a63c9;background-image:linear-gradient(135deg,#0a4fae,#1ea4ff);color:#fff;text-align:center;padding:28px 22px">
        <img src="https://zayystore.my.id/img/logo-192.png?v=5" width="60" height="60" alt="ZayyStore" style="display:inline-block;border-radius:14px">
        <div style="font-size:13px;font-weight:800;letter-spacing:3px;margin-top:8px">ZAYYSTORE</div>
        <div style="font-size:24px;font-weight:800;margin-top:12px">${order.T ? 'Pembayaran' : 'Pesanan'} berhasil &#10003;</div>
        <div style="font-size:13px;margin-top:6px;opacity:.9">Terima kasih sudah belanja di ZayyStore!</div>
      </div>
      <div style="padding:20px 22px 24px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${info('ID Pesanan', esc(order.o))}${info('Tanggal', `${esc(date)} WIB`)}${order.n ? info('Nama penerima', esc(order.n)) : ''}
        </table>
        ${deliveryHtml(order, deliveries)}
        ${deliveries.length > 1 ? priceRows(order, deliveries.length) : ''}${contactHtml(order, deliveries)}
        <p style="color:#71809a;font-size:12px;text-align:center;margin:18px 0 0">Simpan email ini sebagai bukti pembelian.<br>Butuh bantuan? Balas email ini dengan menyebut ID pesanan.</p>
      </div>
    </div>
  </div>`;
}

async function sendEmail(order, deliveries) {
  const key = process.env.RESEND_API_KEY;
  const gUser = process.env.GMAIL_USER, gPass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (!order.e || !((gUser && gPass) || key)) return;
  const html = emailHtml(order, deliveries);
  const subject = `Pesanan ${order.o} berhasil — ZayyStore`;
  if (gUser && gPass) {                               // Gmail (SMTP + App Password) — diutamakan bila diisi
    const tr = require('nodemailer').createTransport({ service: 'gmail', auth: { user: gUser, pass: gPass }, connectionTimeout: 8000, socketTimeout: 10000 });
    await tr.sendMail({ from: `ZayyStore <${gUser}>`, to: order.e, subject, html, replyTo: process.env.MAIL_REPLY_TO || gUser });
    return;
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || 'ZayyStore <onboarding@resend.dev>',
      to: [order.e],
      subject,
      html,
      reply_to: process.env.MAIL_REPLY_TO || undefined,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error('Resend ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 200));
}

async function sendDiscord(order, kp, deliveries, oversold) {
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return;
  const manual = deliveries.some((d) => d.manual);
  const lines = deliveries.map((d) => `• ${d.name} × ${d.qty}${d.manual ? ' ⚠️ PROSES MANUAL' : ''}`).join('\n');
  await fetch(hook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      embeds: [{
        title: manual ? '⚠️ Pesanan baru — perlu tindakan admin' : '✅ Pesanan baru terbayar',
        color: manual ? 0xf2a400 : 0xff7a1a,
        fields: [
          { name: 'ID Pesanan', value: order.o, inline: true },
          { name: 'Total dibayar', value: rupiah(kp.amount || order.T), inline: true },
          ...(order.n ? [{ name: 'Nama Penerima', value: order.n, inline: true }] : []),
          ...(order.ad ? [{ name: '➕ Tambahan', value: order.ad.map((x) => x[1]).join(', '), inline: false }] : []),
          { name: 'Email', value: order.e || '-', inline: false },
          ...(order.w ? [{ name: 'WhatsApp', value: `https://wa.me/${order.w}`, inline: false }] : []),
          { name: 'Produk', value: lines || '-', inline: false },
          ...(oversold && oversold.length ? [{ name: '⚠️ Stok kurang (kelebihan jual)', value: oversold.join(', '), inline: false }] : []),
        ],
        timestamp: new Date().toISOString(),
      }],
    }),
    signal: AbortSignal.timeout(8000),
  });
}

module.exports = { fulfill, manualContact, rupiah, esc, emailHtml };
