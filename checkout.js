/* ZayyStore — checkout Midtrans Snap: form data → popup bayar → polling status → pengiriman otomatis */
(() => {
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const money = n => "Rp " + Number(n).toLocaleString("id-ID");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const toast = m => window.toast ? window.toast(m) : null;
  const LS = {
    get(k, d){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch{ return d; } },
    set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch{} },
  };
  const api = async (path, opts) => {
    const r = await fetch(path, opts);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || "Terjadi kesalahan. Coba lagi."); e.data = j; e.status = r.status; throw e; }
    return j;
  };

  const modal = $("#checkoutModal");
  const steps = { pay:$("#stepPay"), done:$("#stepDone"), end:$("#stepEnd") };
  let active = null;          // {token, orderId, amount, expiresAt, mode, snapToken, ...}
  let snapLoading = null;
  let pollTimer = null, tickTimer = null, polling = false;

  /* ---------- tampilan ---------- */
  function show(name){
    Object.entries(steps).forEach(([k,el]) => el.hidden = k !== name);
    const n = name === "pay" ? 2 : 3;
    $$("#coSteps li").forEach(li => { const s=+li.dataset.s; li.classList.toggle("on", s===n); li.classList.toggle("ok", s<n); });
    $("#coSteps").hidden = name === "end";
    modal.scrollTop = 0;
  }
  const openModal = () => { modal.classList.add("open"); modal.setAttribute("aria-hidden","false"); document.body.classList.add("no-scroll"); };
  function closeModal(){
    stopTimers(); modal.classList.remove("open"); modal.setAttribute("aria-hidden","true");
    document.body.classList.remove("no-scroll");
    document.dispatchEvent(new CustomEvent("zs:payclosed"));
  }
  function stopTimers(){ clearInterval(pollTimer); clearInterval(tickTimer); pollTimer = tickTimer = null; }

  /* ---------- riwayat pesanan (di browser ini) ---------- */
  const orders = () => LS.get("zs_orders", []);
  function upsertOrder(o){
    const list = orders().filter(x => x.orderId !== o.orderId);
    list.unshift({ ...(orders().find(x => x.orderId === o.orderId) || {}), ...o });
    LS.set("zs_orders", list.slice(0, 25));
  }

  /* ---------- langkah 2: bayar lewat Midtrans ---------- */
  function loadSnap(src, clientKey) {
    if (window.snap) return Promise.resolve();
    return snapLoading ||= new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = src; s.setAttribute("data-client-key", clientKey);
      s.onload = () => ok();
      s.onerror = () => { s.remove(); snapLoading = null; no(new Error("snap.js gagal dimuat")); };
      document.head.appendChild(s);
    });
  }

  let paying = false; // cegah popup dibuka dua kali
  async function paySnap() {
    if (!active || paying) return;
    paying = true;
    const { snapToken, snapJs, clientKey } = active;
    try {
      await loadSnap(snapJs, clientKey);
      try { window.snap.hide(); } catch {} // tutup sisa popup sebelumnya
      window.snap.pay(snapToken, {
        onSuccess: () => poll(),
        onPending: () => poll(),
        onError: () => toast("Pembayaran gagal. Coba metode lain."),
        onClose: () => poll(),
      });
    } catch {
      toast("Pembayaran belum bisa dibuka. Tekan Bayar lagi.");
    } finally { paying = false; }
  }

  function startPay(o) {
    stopTimers();
    active = { token:o.token, orderId:o.orderId, amount:o.amount, expiresAt:o.expiresAt, mode:o.mode,
      snapToken:o.snapToken, payMethod:o.payMethod, redirectUrl:o.redirectUrl, clientKey:o.clientKey, snapJs:o.snapJs };
    show("pay");
    $("#payAmount").textContent = money(o.amount);
    $("#payOrderId").textContent = o.orderId;
    $("#payStatusText").textContent = "Menunggu pembayaran…";
    $(".pay-steps").innerHTML = o.payMethod === "store"
      ? "<li>Tekan <b>Bayar sekarang</b>, pilih Indomaret atau Alfamart</li><li>Tunjukkan kode bayar ke kasir</li><li>Pesanan diproses otomatis setelah lunas</li>"
      : "<li>Tekan <b>Bayar sekarang</b></li><li>Scan QRIS dengan m-banking atau e-wallet</li><li>Halaman ini otomatis berubah saat lunas</li>";
    $("#sandboxBox").hidden = o.mode !== "sandbox" || !(window.zsAuth && zsAuth.isAdmin()); // info uji coba hanya untuk admin
    tick(); tickTimer = setInterval(tick, 1000);
    pollTimer = setInterval(poll, 3000); poll();
    paySnap();
  }

  function tick() {
    if (!active) return;
    const left = Math.max(0, Math.floor((active.expiresAt - Date.now()) / 1000));
    const two = n => String(n).padStart(2,"0");
    $("#payTimer").textContent = (left >= 3600 ? two(Math.floor(left/3600)) + ":" : "") + two(Math.floor(left/60) % 60) + ":" + two(left%60);
    $("#payTimer").classList.toggle("low", left < 60);
    if (left === 0 && !active.finalCheck) { active.finalCheck = true; poll(true); }
  }

  async function poll(final = false) {
    if (!active || polling) return;
    polling = true;
    const token = active.token;
    try {
      const s = await api(`/api/status?token=${encodeURIComponent(token)}`);
      if (!active || active.token !== token) return;
      if (s.status === "paid") return finish(s);
      if (s.status === "processing") $("#payStatusText").textContent = "Pembayaran diterima, menyiapkan pesanan…";
      else if (s.status === "expired") return expire(s);
      else if (final) return expire(s);
    } catch (e) {
      if (e.status === 409 && e.data && e.data.status === "error") { stopTimers(); return fail(e.data); }
    } finally { polling = false; }
  }

  $("#payNow").addEventListener("click", paySnap);
  $("#payClose").addEventListener("click", closeModal);

  /* ---------- langkah 3: selesai ---------- */
  function finish(s) {
    stopTimers();
    upsertOrder({ orderId:s.orderId, status:"paid" });
    show("done"); window.zsConfetti && zsConfetti();
    $("#doneIcon").className = "done-icon"; $("#doneIcon").textContent = "✓";
    $("#doneTitle").innerHTML = "Pembayaran <span>berhasil!</span>";
    $("#doneSub").innerHTML = `ID Pesanan <b>${esc(s.orderId)}</b> • ${money(s.total)}${s.email ? `<br>Salinan detail dikirim ke <b>${esc(s.email)}</b> (cek folder spam bila belum masuk).` : ""}`;
    $("#deliveryList").innerHTML = (s.deliveries || []).map(d => `
      <div class="delivery ${d.manual ? "manual" : ""}">
        <div class="d-head"><b>${esc(d.title)}</b><span>× ${d.qty}</span></div>
        <p>${esc(d.message)}</p>
        ${(d.codes || []).map(c => `<div class="code"><code>${esc(c)}</code><button type="button" data-copy="${esc(c)}">Salin</button></div>`).join("")}
      </div>`).join("");
    const cb = $("#contactBox");
    if (s.contact) { cb.innerHTML = `<a class="wa" href="${esc(s.contact.wa)}" target="_blank" rel="noopener">💬 Chat Admin di WhatsApp</a><a class="dc" href="${esc(s.contact.discord)}" target="_blank" rel="noopener">Buka Discord</a>`; cb.hidden = false; }
    else { cb.innerHTML = ""; cb.hidden = true; }
    if (s.contact) $("#doneSub").innerHTML += `<br>${s.shipped ? "✅ Pesanan sudah dikirim admin." : "⏳ Pesanan manual — chat admin agar segera diproses."}`;
    confetti();
  }

  function expire(s) {
    stopTimers();
    upsertOrder({ orderId:active ? active.orderId : s.orderId, status:"expired" });
    show("end");
    $("#endIcon").className = "done-icon warn"; $("#endIcon").textContent = "⌛";
    $("#endTitle").innerHTML = "Waktu pembayaran <span>habis</span>";
    $("#endSub").textContent = "Pesanan ini sudah tidak berlaku. Jangan bayar ke kode lama, buat pesanan baru.";
    $("#endRetry").textContent = "Buat pesanan baru";
    $("#endRetry").onclick = () => { closeModal(); if (!document.body.classList.contains("co-page")) location.hash = "#produk"; };
  }

  function fail(d) {
    show("end");
    $("#endIcon").className = "done-icon bad"; $("#endIcon").textContent = "!";
    $("#endTitle").innerHTML = "Perlu <span>bantuan admin</span>";
    $("#endSub").textContent = d.error || "Terjadi masalah pada pesanan ini.";
    $("#endRetry").textContent = "Tutup";
    $("#endRetry").onclick = closeModal;
  }

  $("#doneAgain").addEventListener("click", () => { closeModal(); const p = document.getElementById("produk"); if (p) p.scrollIntoView({ behavior:"smooth" }); else location.href = "index.html#produk"; });
  $("#deliveryList").addEventListener("click", e => { const b = e.target.closest("[data-copy]"); if (b) copy(b.dataset.copy, "Disalin ✓"); });

  /* ---------- buka pesanan lama ---------- */
  async function openOrder(token) {
    openModal();
    try {
      const s = await api(`/api/status?token=${encodeURIComponent(token)}`);
      if (s.status === "paid") return finish(s);
      if (s.status === "expired") { active = { orderId:s.orderId }; return expire(s); }
      startPay({ ...s, token });
    } catch (e) {
      show("end"); $("#endIcon").className = "done-icon bad"; $("#endIcon").textContent = "!";
      $("#endTitle").innerHTML = "Pesanan <span>tidak ditemukan</span>"; $("#endSub").textContent = e.message;
      $("#endRetry").textContent = "Tutup"; $("#endRetry").onclick = closeModal;
    }
  }

  /* ---------- util ---------- */
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } catch {} t.remove();
    }
    toast(msg);
  }

  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const host = $("#stepDone"); const colors = ["#ff7a1a","#ffa24d","#7dff8f","#f2c400","#a855f7"];
    for (let i = 0; i < 36; i++) {
      const p = document.createElement("i"); p.className = "confetti";
      p.style.cssText = `left:${Math.random()*100}%;background:${colors[i%5]};animation-delay:${Math.random()*.4}s;--dx:${(Math.random()-.5)*160}px;--r:${Math.random()*720}deg`;
      host.appendChild(p); setTimeout(() => p.remove(), 2200);
    }
  }

  $("#checkoutClose").addEventListener("click", closeModal);
  modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { if (modal.classList.contains("open")) closeModal(); } });
  // tab lain/ponsel dibuka kembali setelah bayar di aplikasi bank -> segera cek status
  document.addEventListener("visibilitychange", () => { if (!document.hidden && active && modal.classList.contains("open") && !steps.pay.hidden) poll(); });

  window.ZSCheckout = { preload: c => { if (c) loadSnap(c.snapJs, c.clientKey).catch(() => {}); }, start: o => { openModal(); upsertOrder({ token:o.token, orderId:o.orderId, total:o.total, ts:Date.now(), status:"pending" }); startPay(o); }, openOrder };
})();
