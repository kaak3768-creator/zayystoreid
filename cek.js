/* ZayyStore — halaman Cek Pesanan: daftar pesanan milik akun */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => Number(n) === 0 ? "Gratis" : "Rp " + Number(n).toLocaleString("id-ID");
  window.toast = (m) => { const el = $("#toast"); el.textContent = m; el.classList.add("show"); clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => el.classList.remove("show"), 2800); };
  const BADGE = { pending: ["Menunggu pembayaran", "wait", "Bayar"], process: ["Lunas • diproses admin", "proc", "Detail"], done: ["Selesai", "ok", "Detail"], expired: ["Kedaluwarsa", "off", ""] };
  let list = [], seq = 0;

  const note = (html) => { $("#ckList").innerHTML = `<div class="bl-card ck-empty">${html}</div>`; };
  function paint() {
    if (!list.length) return note('<b>Belum ada pesanan</b><p>Pesanan yang kamu buat dengan akun ini muncul di sini.</p><a class="ck-b" href="index.html#produk">Lihat produk</a>');
    $("#ckList").innerHTML = list.map((o) => {
      const [label, cls, act] = BADGE[o.status];
      return `<article class="bl-card ck-item"><button type="button" class="ck-x" data-del="${esc(o.orderId)}" aria-label="Hapus dari riwayat" title="Hapus dari riwayat">×</button>${o.img ? `<img src="${esc(o.img)}" alt="">` : '<span class="ph">📦</span>'}<div class="tx"><span class="ck-st ${cls}">${label}</span><h3>${esc(o.items.join(", "))}</h3>${o.addons.length ? `<p>Tambahan: ${esc(o.addons.join(", "))}</p>` : ""}${o.name ? `<p>Penerima: ${esc(o.name)}</p>` : ""}<small>${new Date(o.ts).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })} • ${esc(o.orderId)}</small></div><div class="side"><strong>${money(o.total)}</strong>${act ? `<button type="button" class="ck-b" data-order="${esc(o.orderId)}">${act}</button>` : o.productId ? `<a class="ck-b" href="checkout.html?id=${encodeURIComponent(o.productId)}">Beli lagi</a>` : ""}</div></article>`;
    }).join("");
  }

  async function remove(id, btn) {
    const o = list.find((x) => x.orderId === id);
    if (!o) return;
    const warn = o.status === "pending" ? "\nPesanan ini belum dibayar, tombol Bayar-nya ikut hilang."
      : o.status === "process" ? "\nPesanan ini masih diproses. Catat ID-nya kalau nanti perlu chat admin." : "";
    if (!confirm(`Hapus pesanan ${id} dari riwayat?${warn}`)) return;
    btn.disabled = true;
    try {
      const r = await fetch("/api/orders", { method: "POST", headers: { ...zsAuth.headers(), "Content-Type": "application/json" }, body: JSON.stringify({ orderId: id }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error);
      seq++; // abaikan pemuatan lama yang masih berjalan
      list = list.filter((x) => x.orderId !== id);
      paint(); toast("Pesanan dihapus dari riwayat");
    } catch (e) { btn.disabled = false; toast(e.message || "Gagal menghapus, coba lagi."); }
  }

  async function load() {
    const my = ++seq;
    const s = window.zsAuth.session();
    if (!s) { list = []; return note('<b>Login dulu ya</b><p>Masuk dengan akun yang kamu pakai saat membeli.</p><button type="button" class="ck-b" id="ckLogin">Login</button>'); }
    if (!list.length) note("<p>Memuat pesanan…</p>");
    try {
      const r = await fetch("/api/orders", { headers: zsAuth.headers() });
      const j = await r.json();
      if (my !== seq) return;
      if (!r.ok) throw new Error(j.error);
      list = j.orders; paint();
      // cek ulang ke server pembayaran untuk yang belum lunas (mis. baru saja dibayar)
      const wait = list.filter((o) => o.status === "pending" || (o.status === "expired" && Date.now() - o.ts < 86400e3)).slice(0, 5);
      let changed = false;
      await Promise.all(wait.map(async (o) => {
        try {
          const st = await (await fetch(`/api/status?token=${encodeURIComponent(o.token)}`)).json();
          if (st.status === "paid") { o.status = (st.deliveries || []).some((d) => d.manual) && !st.shipped ? "process" : "done"; changed = true; }
        } catch {}
      }));
      if (changed && my === seq) paint();
    } catch (e) { if (my === seq) note(`<b>Gagal memuat</b><p>${esc(e.message || "Muat ulang halaman.")}</p>`); }
  }

  $("#ckList").addEventListener("click", (e) => {
    if (e.target.closest("#ckLogin")) return void zsAuth.requireLogin(load);
    const x = e.target.closest("button[data-del]"); if (x) return void remove(x.dataset.del, x);
    const b = e.target.closest("button[data-order]"); if (!b) return;
    const o = list.find((x) => x.orderId === b.dataset.order);
    if (o) ZSCheckout.openOrder(o.token);
  });
  $("#ckRefresh").addEventListener("click", load);
  $("#loginBtn").addEventListener("click", () => setTimeout(load, 0));       // keluar
  $("#loginForm").addEventListener("submit", () => { window.zsAuth.pending = load; });
  document.addEventListener("zs:payclosed", load);
  load();
})();
