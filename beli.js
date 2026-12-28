/* ZayyStore — halaman checkout satu produk (tanpa keranjang). Harga akhir selalu dihitung ulang di server. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => Number(n) === 0 ? "Gratis" : "Rp " + Number(n).toLocaleString("id-ID");
  const store = { get(k) { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  window.toast = (m) => { const el = $("#toast"); el.textContent = m; el.classList.add("show"); clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => el.classList.remove("show"), 2800); };
  const api = async (path, body, headers) => {
    const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) } : undefined);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Terjadi kesalahan. Coba lagi.");
    return j;
  };
  const ICONS = {
    proteksi: ["#16a34a", '<path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z" fill="#fff"/><path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="#16a34a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'],
    prioritas: ["#f59e0b", '<path d="M13.5 2 4.5 13.5h6L9.5 22l10-12h-6.5z" fill="#fff"/>'],
    garansi: ["#7c3aed", '<path d="M3 7.5 8 11l4-6.5 4 6.5 5-3.5L19 18H5z" fill="#fff"/><rect x="5" y="19.2" width="14" height="2.3" rx="1" fill="#fff"/>'],
  };

  /* baris "- ..." jadi poin, baris berakhiran ":" jadi judul */
  const fmt = (t) => String(t || "").replace(/\r/g, "").split("\n").map((l) => {
    l = l.trim(); if (!l) return "";
    const m = /^(?:[-•*✓✔])\s+(.+)$/.exec(l); if (m) return `<p class="li">${esc(m[1])}</p>`;
    return l.length <= 48 && /:$/.test(l) ? `<h4>${esc(l)}</h4>` : `<p>${esc(l)}</p>`;
  }).join("");

  let p = null, coupon = "", discount = 0;
  const picked = () => [...document.querySelectorAll("#blAdds input:checked")].map((i) => p.addons.find((a) => a.id === i.value));
  const total = () => p.price - discount + picked().reduce((s, a) => s + a.price, 0);

  const isUsd = () => localStorage.getItem("zs_lang") === "en" && p.usd > 0;
  const usdFmt = (n) => "$" + Number(n).toFixed(2);
  // Rupiah → tampilan $ memakai perbandingan harga produk, supaya cocok dengan harga dollar yang diisi admin
  const fm = (n) => (isUsd() ? usdFmt((n * p.usd) / p.price) : money(n));
  const fmTotal = () => (isUsd() ? usdFmt(p.usd + (total() - p.price + discount) / 18400 - (discount * p.usd) / p.price) : money(total()));

  function paint() {
    const row = (a, b, c = "") => `<div class="row ${c}"><span>${a}</span><b>${b}</b></div>`;
    $("#blSum").innerHTML = row("Produk", esc(p.name)) + row("Harga", fm(p.price)) + row("Stok", p.stock == null ? "Tersedia" : p.stock)
      + (discount ? row(`Voucher ${esc(coupon)}`, "-" + fm(discount), "disc") : "")
      + picked().map((a) => row(esc(a.name), "+" + (isUsd() ? usdFmt(a.price / 18400) : money(a.price)))).join("") + row("Total", fmTotal(), "tot");
    $("#blPay").textContent = p.soon ? "Coming Soon" : p.stock === 0 ? "Stok Habis" : total() === 0 ? "Ambil Gratis" : "Bayar " + fmTotal();
    $("#blPay").disabled = p.soon || p.stock === 0;
  }

  function render() {
    const photos = [p.img, ...(p.gallery || [])].filter(Boolean);
    const cover = $("#blCover");
    if (photos.length) { cover.src = photos[0]; cover.alt = p.name; cover.parentNode.style.setProperty("--ph", `url("${photos[0]}")`); } else cover.parentNode.classList.add("empty");
    if (photos.length > 1) {
      const th = $("#blThumbs"); th.hidden = false;
      th.innerHTML = photos.map((u, i) => `<button type="button" class="${i ? "" : "on"}" aria-label="Foto ${i + 1}"><img src="${esc(u)}" alt=""></button>`).join("");
      th.addEventListener("click", (e) => {
        const b = e.target.closest("button"); if (!b) return;
        cover.src = b.firstChild.src; cover.parentNode.style.setProperty("--ph", `url("${b.firstChild.src}")`); [...th.children].forEach((x) => x.classList.toggle("on", x === b));
      });
    }
    $("#blName").textContent = p.name;
    $("#blPrice").textContent = fm(p.price);
    const cur = isUsd() ? p.usd : p.price, old = isUsd() ? p.usdWas : p.was;
    if (old > cur) {
      const pct = Math.round((1 - cur / old) * 100);
      $("#blWasRow").hidden = false; $("#blWas").textContent = isUsd() ? usdFmt(old) : money(old); $("#blPct").textContent = `-${pct}%`;
      $("#blBadge").hidden = false; $("#blBadge").textContent = `-${pct}%`;
    }
    $("#blDesc").innerHTML = fmt(p.detail || p.desc) || "<p>Deskripsi belum diisi.</p>";
    if (p.features && p.features.length) { $("#blFeatBox").hidden = false; $("#blFeat").innerHTML = p.features.map((f) => `<li>${esc(f)}</li>`).join(""); }
    if (p.addons && p.addons.length) {
      $("#blAddBox").hidden = false;
      $("#blAdds").innerHTML = p.addons.map((a) => {
        const [bg, svg] = ICONS[a.id] || ICONS.proteksi;
        return `<label class="bl-add"><input type="checkbox" value="${esc(a.id)}"><span class="ic" style="background:${bg}"><svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg></span><span class="tx"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></span><em>+${money(a.price)}</em></label>`;
      }).join("");
      $("#blAdds").addEventListener("change", paint);
    }
    const s = (window.zsAuth && zsAuth.session()) || {};
    $("#fName").value = store.get("zs_name") || (s.role === "admin" ? "" : s.name || "");
    $("#fEmail").value = store.get("zs_email").replace(/"/g, "") || s.email || "";
    $("#fWa").value = store.get("zs_wa62");
    $("#blMsg").hidden = true; $("#blProd").hidden = false; $("#blForm").hidden = false;
    paint();
  }

  $("#fApply").addEventListener("click", async () => {
    const code = $("#fCode").value.trim().toUpperCase(), msg = $("#fCodeMsg");
    coupon = ""; discount = 0; msg.textContent = ""; msg.className = "";
    if (code) {
      try {
        const q = await api("/api/quote", { items: [{ id: p.id, qty: 1 }], coupon: code });
        coupon = code; discount = q.discount; msg.textContent = `Voucher dipakai, hemat ${money(q.discount)}`; msg.className = "ok";
      } catch (e) { msg.textContent = e.message; msg.className = "bad"; }
    }
    paint();
  });
  $("#fCode").addEventListener("input", () => {
    if (!coupon || $("#fCode").value.trim().toUpperCase() === coupon) return;
    coupon = ""; discount = 0; $("#fCodeMsg").textContent = ""; paint();
  });
  $("#fCode").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#fApply").click(); } });
  $("#blForm").addEventListener("input", (e) => { const f = e.target.closest(".bl-f"); if (f) f.classList.remove("bad"); });

  async function submit() {
    const name = $("#fName").value.trim(), email = $("#fEmail").value.trim(), wa = $("#fWa").value.trim();
    const digits = wa.replace(/\D/g, "").length;
    const bad = [["#fName", name.length < 2], ["#fEmail", !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)], ["#fWa", digits < 9 || digits > 15]];
    bad.forEach(([s, b]) => $(s).closest(".bl-f").classList.toggle("bad", b));
    const first = bad.find((x) => x[1]);
    $("#blErr").hidden = true;
    if (first) return $(first[0]).focus();
    if (window.zsAuth && !zsAuth.requireLogin(submit)) return;
    const btn = $("#blPay"); btn.disabled = true; btn.textContent = "Memproses…";
    try {
      const o = await api("/api/checkout", { id: p.id, addons: picked().map((a) => a.id), name, email, wa, coupon }, zsAuth.headers());
      store.set("zs_name", name); store.set("zs_email", email); store.set("zs_wa62", wa);
      ZSCheckout.start(o);
    } catch (e) { $("#blErr").textContent = e.message; $("#blErr").hidden = false; }
    finally { paint(); }
  }
  $("#blForm").addEventListener("submit", (e) => { e.preventDefault(); submit(); });

  (async () => {
    try {
      const id = new URLSearchParams(location.search).get("id");
      const data = await api("/api/products"); 
      p = data.products.find((x) => x.id === id);
      if (!p) { $("#blMsg").innerHTML = 'Produk tidak ditemukan. <a href="index.html#produk">Lihat produk lain</a>'; return; }
      render();
    } catch { $("#blMsg").textContent = "Produk gagal dimuat. Muat ulang halaman."; }
  })();
})();
