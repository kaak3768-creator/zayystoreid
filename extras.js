/* ZayyStore — hitung mundur promo + banner "baru saja membeli".
   - Waktu berakhir promo datang dari SERVER (/api/products -> promo.end).
   - Banner hanya menampilkan pembelian NYATA yang sudah lunas (nama disamarkan, mis. "bu***"). Bila belum ada pembelian, banner tidak muncul. */
(() => {
  const $ = (s) => document.querySelector(s);
  const pad = (n) => String(n).padStart(2, "0");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- hitung mundur promo ---------- */
  let timer = null;
  function startCountdown(promo) {
    const bar = $(".sv-promo"), box = $("#promoCount");
    if (!bar || !box || !promo || !promo.end) return;
    clearInterval(timer);
    const paint = () => {
      let ms = promo.end - Date.now();
      if (ms <= 0) { clearInterval(timer); bar.hidden = true; return; }
      const d = Math.floor(ms / 864e5); ms -= d * 864e5;
      const h = Math.floor(ms / 36e5); ms -= h * 36e5;
      const m = Math.floor(ms / 6e4); ms -= m * 6e4;
      const s = Math.floor(ms / 1e3);
      box.innerHTML = `<span class="lbl">Berakhir dalam</span>${d > 0 ? `<i><b>${d}</b>hari</i>` : ""}<i><b>${pad(h)}</b>jam</i><i><b>${pad(m)}</b>menit</i><i><b>${pad(s)}</b>detik</i>`;
      box.hidden = false;
    };
    paint(); timer = setInterval(paint, 1000);
  }
  if (window.ZS_PROMO) startCountdown(window.ZS_PROMO);
  /* cadangan: bila /api belum terjangkau (mis. index.html dibuka langsung dari folder), pakai tanggal di atribut data-end */
  setTimeout(() => { const bar = $("#promoBar"); if (!window.ZS_PROMO && bar && bar.dataset.end) startCountdown({ end: Date.parse(bar.dataset.end) }); }, 1500);
  document.addEventListener("zs:promo", (e) => startCountdown(e.detail));

  /* ---------- banner pembelian nyata ---------- */
  let feed = [], hideT = null;
  /* Bergantian tanpa mengulang: yang sudah tampil dicatat di browser; baru diulang setelah semuanya tampil. */
  const keyOf = (f) => `${f.who}|${f.item}`;
  const nextBuy = () => {
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem("zs_feed_seen")) || []; } catch {}
    let f = feed.find((x) => !seen.includes(keyOf(x)));
    if (!f) {
      const last = seen[seen.length - 1];
      seen = [];
      f = feed.find((x) => keyOf(x) !== last) || feed[0];
    }
    try { localStorage.setItem("zs_feed_seen", JSON.stringify([...seen, keyOf(f)].slice(-200))); } catch {}
    return f;
  };
  const box = document.createElement("div");
  box.className = "zs-feed"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); box.hidden = true;
  document.body.appendChild(box);
  const hide = () => { box.classList.remove("show"); setTimeout(() => { box.hidden = true; }, 450); };
  async function load() {
    try { const r = await fetch("/api/products?feed=1"); const j = await r.json(); feed = Array.isArray(j.feed) ? j.feed : []; } catch { /* abaikan */ }
  }
  function show(real) {
    if (document.hidden) return;
    // bergantian: kartu voucher, lalu pembelian nyata (bila ada)
    const promo = Date.now() < Date.parse("2027-01-31T23:59:59+07:00");
    const f = real && feed.length ? nextBuy() : null;
    if (!f && (real || !promo)) return;
    const bag = '<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM9 10V6a3 3 0 0 1 6 0v4"/></svg></span>';
    box.innerHTML = bag + (f
      ? `<div><b>${esc(f.who)}</b> telah membeli<br><strong>${esc(f.item)}</strong></div>`
      : '<div>Pakai kode voucher <b>WINTER2027</b><br><strong>Diskon 10%</strong> sampai 31 Januari 2027<small>Ketuk untuk salin kode</small></div>') + '<button type="button" aria-label="Tutup">×</button>';
    box.onclick = f ? null : (e) => { if (e.target.closest("button")) return; navigator.clipboard?.writeText("WINTER2027").then(() => { const t = box.querySelector("small"); if (t) t.textContent = "Kode disalin ✓"; }); };
    box.hidden = false; requestAnimationFrame(() => box.classList.add("show"));
    clearTimeout(hideT); hideT = setTimeout(hide, 7000);
    box.querySelector("button").onclick = () => { clearTimeout(hideT); hide(); };
  }
  const intro = $("#intro");
  const go = () => {
    show(); setInterval(() => show(), 60000); // voucher tiap 1 menit
    const buy = async () => { await load(); show(true); };
    setTimeout(() => { buy(); setInterval(buy, 60000); }, 30000); // pembelian asli, di sela-selanya
  };
  setTimeout(go, 6000);
})();
