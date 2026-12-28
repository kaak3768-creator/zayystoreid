/* ZayyStore — halaman produk: foto-foto di kiri (bisa dipilih), deskripsi di kanan.
   Data dari admin panel: foto sampul (img), foto galeri (gallery), deskripsi singkat (desc) & lengkap (detail).
   Aman dihapus bersama pview.css (hapus juga barisnya di index.html dan tombol "Lihat detail" di script.js). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => Number(n) === 0 ? "Gratis" : "Rp " + Number(n).toLocaleString("id-ID");
  const list = () => window.ZS_LIST || [];
  const catInfo = (id) => {
    for (const c of window.ZS_CATS || []) {
      if (c.id === id) return { c, name: c.name, top: c.id };
      for (const s of c.subs || []) if (s.id === id) return { c, name: s.name, top: c.id };
    }
    return null;
  };

  /* teks deskripsi -> HTML aman: baris "- ..." jadi poin, baris pendek berakhiran ":" jadi judul, baris kosong = paragraf baru */
  function fmt(text) {
    const lines = String(text || "").replace(/\r/g, "").split("\n");
    let html = "", para = [], items = [];
    const flushP = () => { if (para.length) { html += `<p>${para.map(esc).join("<br>")}</p>`; para = []; } };
    const flushL = () => { if (items.length) { html += `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`; items = []; } };
    for (const raw of lines) {
      const l = raw.trim();
      if (!l) { flushP(); flushL(); continue; }
      const m = /^(?:[-•*✓✔]|\d+[.)])\s+(.+)$/.exec(l);
      if (m) { flushP(); items.push(m[1]); continue; }
      if (l.length <= 48 && /:$/.test(l)) { flushP(); flushL(); html += `<h4>${esc(l.slice(0, -1))}</h4>`; continue; }
      flushL(); para.push(l);
    }
    flushP(); flushL();
    return html;
  }

  /* ---------- kerangka (dibuat sekali) ---------- */
  const ov = document.createElement("div");
  ov.className = "dt-ov pv-ov"; ov.id = "pvOv";
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "pvTitle"); ov.setAttribute("aria-hidden", "true");
  ov.innerHTML = `
    <div class="pv-box" id="pvBox" tabindex="-1">
      <button type="button" class="pv-x" id="pvX" aria-label="Tutup">×</button>
      <div class="pv-gal">
        <div class="pv-stage" id="pvStage">
          <div class="pv-art"><b>ZAYY<br>STORE</b></div>
          <img class="pv-main" id="pvMain" alt="" draggable="false">
          <button type="button" class="pv-nav prev" id="pvPrev" aria-label="Foto sebelumnya">‹</button>
          <button type="button" class="pv-nav next" id="pvNext" aria-label="Foto berikutnya">›</button>
          <span class="pv-count" id="pvCount" aria-live="polite"></span>
          <button type="button" class="pv-zoom" id="pvZoom" aria-label="Perbesar foto">⤢</button>
        </div>
        <p class="pv-th-cap" id="pvThCap">📷 Pilih salah satu foto di bawah untuk melihatnya lebih jelas</p>
        <div class="pv-thumbs" id="pvThumbs" role="tablist" aria-label="Pilih foto produk"></div>
      </div>
      <div class="pv-info">
        <div class="pv-scroll" id="pvScroll">
          <div class="pv-chips" id="pvChips"></div>
          <h2 id="pvTitle"></h2>
          <p class="pv-tag" id="pvTag"></p>
          <div class="pv-meta"><span class="pv-stock" id="pvStock"></span><a class="pv-ask" id="pvAsk" target="_blank" rel="noopener">💬 Tanya dulu ke admin</a></div>
          <div class="pv-bundle" id="pvBundle"></div>
          <section class="pv-desc"><h3>📝 Deskripsi produk</h3><div class="pv-body" id="pvBody"></div></section>
          <ul class="pv-trust"><li>⚡ Bayar pakai QRIS</li><li>🔒 Transaksi aman</li><li>💬 Dibantu admin</li></ul>
        </div>
        <div class="pv-buy">
          <div class="pv-price"><s id="pvWas"></s><strong id="pvPrice"></strong><em id="pvSave"></em></div>
          <div class="pv-actions"><button type="button" class="pv-share" id="pvShare" aria-label="Bagikan produk">🔗</button><button type="button" class="pv-cta" id="pvBuy">Beli Sekarang</button></div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(ov);
  const g = (id) => $("#" + id, ov);
  const box = g("pvBox"), stage = g("pvStage"), main = g("pvMain"), thumbs = g("pvThumbs"), count = g("pvCount"), buy = g("pvBuy");

  let cur = null, imgs = [], idx = 0, seq = 0, lastFocus = null, swipedAt = 0;

  /* ---------- galeri ---------- */
  function show(i) {
    if (!imgs.length) return;
    const n = imgs.length;
    idx = ((i % n) + n) % n;
    const src = imgs[idx], my = ++seq;
    main.classList.add("is-swap");
    const im = new Image();
    const done = () => {
      if (my !== seq) return;
      main.src = src; main.alt = `${cur ? cur.name : "Produk"} — foto ${idx + 1} dari ${n}`;
      stage.style.setProperty("--pvbg", `url("${src.replace(/"/g, "%22")}")`);
      requestAnimationFrame(() => main.classList.remove("is-swap"));
    };
    im.onload = im.onerror = done; im.src = src;
    count.textContent = `${idx + 1} / ${n}`;
    [...thumbs.children].forEach((t, k) => { t.setAttribute("aria-selected", k === idx ? "true" : "false"); t.tabIndex = k === idx ? 0 : -1; });
    const t = thumbs.children[idx];
    if (t && n > 1) thumbs.scrollTo({ left: t.offsetLeft - (thumbs.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
    if (n > 1) [idx + 1, idx - 1].forEach((j) => { const u = imgs[(j + n) % n]; if (u) new Image().src = u; });
  }

  /* ---------- buka / tutup ---------- */
  function open(id) {
    const p = list().find((x) => x.id === id);
    if (!p) return;
    cur = p;
    imgs = [p.img, ...(Array.isArray(p.gallery) ? p.gallery : [])].filter(Boolean);

    const ci = catInfo(p.cat);
    g("pvChips").innerHTML = (ci ? `<span class="pv-chip">${esc(ci.c.icon)} ${esc(ci.name)}</span>` : "")
      + (p.featured ? '<span class="pv-chip hot">🔥 Terlaris</span>' : "") + (p.bundle ? '<span class="pv-chip bun">★ Paket hemat</span>' : "")
      + (p.auto ? '<span class="pv-chip fast">⚡ Proses instan</span>' : '<span class="pv-chip quick">🕒 Pembuatan cepat</span>');
    g("pvTitle").textContent = p.name;
    g("pvTag").textContent = p.detail ? (p.desc || "") : "";
    g("pvBody").innerHTML = fmt(p.detail || p.desc) || '<p class="pv-none">Deskripsi produk belum diisi.</p>';

    g("pvAsk").href = `https://wa.me/6282267785229?text=${encodeURIComponent(`Halo min, mau tanya soal produk "${p.name}"`)}`;

    const st = g("pvStock");
    if (p.stock == null) { st.className = "pv-stock"; st.textContent = "Stok tersedia"; }
    else if (p.stock === 0) { st.className = "pv-stock out"; st.textContent = "Stok habis"; }
    else if (p.stock <= 5) { st.className = "pv-stock low"; st.textContent = `Hampir habis — sisa ${p.stock}`; }
    else { st.className = "pv-stock"; st.textContent = `Stok tersedia (${p.stock})`; }

    g("pvBundle").innerHTML = Array.isArray(p.bundle) && p.bundle.length
      ? `<h4>🎁 Isi paket</h4><ul>${p.bundle.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : "";
    const en = localStorage.getItem("zs_lang")==="en"&&p.usd>0, now = en ? p.usd : p.price, old = en ? p.usdWas : p.was, fm = en ? (n) => "$" + Number(n).toFixed(2) : money, was = old > now ? old : 0, save = was ? was - now : 0;
    g("pvWas").textContent = save ? fm(was) : "";
    g("pvPrice").textContent = fm(now);
    g("pvSave").textContent = save ? `Hemat ${fm(save)}` : "";
    buy.disabled = p.stock === 0 || !!p.soon;
    buy.textContent = p.soon ? "Coming Soon" : p.stock === 0 ? "Stok habis" : p.price === 0 ? "Ambil Gratis" : "Beli Sekarang";

    stage.classList.toggle("is-empty", !imgs.length);
    stage.classList.toggle("is-single", imgs.length < 2);
    stage.style.removeProperty("--pvbg");
    thumbs.classList.toggle("is-single", imgs.length < 2);
    g("pvThCap").hidden = imgs.length < 2;
    thumbs.innerHTML = imgs.length > 1
      ? imgs.map((u, k) => `<button type="button" class="pv-th" role="tab" data-i="${k}" aria-label="Lihat foto ${k + 1}"><img src="${esc(u)}" alt="" loading="lazy" draggable="false"></button>`).join("") : "";
    main.removeAttribute("src");
    if (imgs.length) show(0);

    g("pvScroll").scrollTop = 0; box.scrollTop = 0;
    if (!ov.classList.contains("open")) {
      lastFocus = document.activeElement;
      const sbw = window.innerWidth - document.documentElement.clientWidth;   // lebar scrollbar (hanya desktop; HP = 0)
      document.documentElement.classList.add("pv-lock");
      if (sbw > 0 && sbw < 40 && matchMedia("(pointer:fine)").matches) document.body.style.paddingRight = sbw + "px";
    }
    ov.classList.add("open"); ov.setAttribute("aria-hidden", "false");
    setTimeout(() => box.focus({ preventScroll: true }), 50);
  }

  function close() {
    if (!ov.classList.contains("open")) return;
    ov.classList.remove("open"); ov.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("pv-lock"); document.body.style.paddingRight = "";
    const f = lastFocus; lastFocus = null; cur = null; seq++;
    if (f && document.contains(f) && f.focus) { try { f.focus({ preventScroll: true }); } catch {} }
  }

  /* ---------- interaksi ---------- */
  g("pvX").addEventListener("click", close);
  ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
  g("pvPrev").addEventListener("click", () => show(idx - 1));
  g("pvNext").addEventListener("click", () => show(idx + 1));
  g("pvZoom").addEventListener("click", () => { if (main.getAttribute("src")) main.click(); });   // diperbesar oleh nova4.js (lightbox)
  thumbs.addEventListener("click", (e) => { const b = e.target.closest(".pv-th"); if (b) show(Number(b.dataset.i)); });
  thumbs.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault(); e.stopPropagation(); show(idx + (e.key === "ArrowRight" ? 1 : -1));
    const t = thumbs.children[idx]; if (t) t.focus({ preventScroll: true });
  });

  /* geser jari / seret mouse untuk ganti foto */
  let sx = null, sy = 0;
  stage.addEventListener("pointerdown", (e) => { if ((e.pointerType === "mouse" && e.button !== 0) || e.target.closest("button")) return; sx = e.clientX; sy = e.clientY; });
  stage.addEventListener("pointerup", (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (imgs.length > 1 && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { swipedAt = Date.now(); show(idx + (dx < 0 ? 1 : -1)); }
  });
  stage.addEventListener("pointercancel", () => { sx = null; });
  stage.addEventListener("click", (e) => { if (Date.now() - swipedAt < 400) { e.stopPropagation(); e.preventDefault(); } }, true);   // habis geser jangan langsung zoom

  buy.addEventListener("click", () => {
    if (!cur) return;
    const btn = document.querySelector(`.add-cart[data-id="${CSS.escape(cur.id)}"]`);
    close();
    if (btn) btn.click();
  });

  g("pvShare").addEventListener("click", async () => {
    if (!cur) return;
    const url = `${location.href.split(/[?#]/)[0]}?p=${encodeURIComponent(cur.id)}`, name = cur.name;
    if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ title: name, text: name + " — ZayyStore", url }); } catch {} return; }
    try { await navigator.clipboard.writeText(url); }
    catch { const t = document.createElement("textarea"); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch {} t.remove(); }
    if (window.toast) window.toast("Link produk tersalin 🔗 — kirim ke temanmu!");
  });

  /* keyboard (fase capture supaya Esc pertama menutup zoom foto, baru kemudian halaman produk) */
  document.addEventListener("keydown", (e) => {
    if (!ov.classList.contains("open") || document.querySelector(".nova-lb.open")) return;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowLeft" && imgs.length > 1) { e.preventDefault(); show(idx - 1); }
    else if (e.key === "ArrowRight" && imgs.length > 1) { e.preventDefault(); show(idx + 1); }
    else if (e.key === "Tab") {
      const f = [...box.querySelectorAll('button:not([disabled]):not([tabindex="-1"]),a[href]')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const a = document.activeElement;
      if (e.shiftKey && (a === f[0] || a === box)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }, true);

  /* klik kartu produk (di luar tombol) atau tombol "Lihat detail" membuka halaman produk */
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".sv-detail");
    if (b && b.dataset.detail) { e.preventDefault(); open(b.dataset.detail); return; }
    const card = e.target.closest(".product-card.sv-card");
    if (!card || !card.dataset.id || e.target.closest("button, a, input, select, textarea, label")) return;
    open(card.dataset.id);
  });

  /* tautan bagikan (?p=idProduk) langsung membuka halaman produknya */
  const want = new URLSearchParams(location.search).get("p");
  let deepDone = false;
  const tryDeep = () => { if (deepDone || !want || !list().some((x) => x.id === want)) return; deepDone = true; open(want); };
  if (want) { document.addEventListener("zs:promo", tryDeep); tryDeep(); }   // tryDeep() juga dipanggil langsung: produk bisa saja sudah termuat sebelum file ini jalan

  window.ZSProductView = { open, close };
})();
