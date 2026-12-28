/* ZayyStore — pilihan bahasa: Indonesia (asli) atau Internasional (Inggris + harga dolar).
   Matikan: hapus <script src="i18n.js"> dari halaman HTML. */
(() => {
  "use strict";
  const RATE = 18400; // kurs: Rp per 1 USD (ubah di sini)
  let lang = null;
  try { lang = localStorage.getItem("zs_lang"); } catch {}
  const pick = (l) => { try { localStorage.setItem("zs_lang", l); } catch {} location.reload(); };

  function ui() {
    const css = document.createElement("style");
    css.textContent = ".zl-ov{position:fixed;inset:0;z-index:2147483000;background:#041a33d9;display:grid;place-items:center;padding:18px}.zl-box{background:#fff;color:#142744;border-radius:20px;padding:24px;width:100%;max-width:360px;text-align:center;font-family:Poppins,sans-serif}.zl-box h3{margin:0 0 4px;font-size:19px}.zl-box p{margin:0 0 16px;font-size:12px;color:#64748b}.zl-box button{display:block;width:100%;margin-top:10px;padding:14px;border-radius:12px;border:2px solid #0a8de8;background:#fff;color:#0a63c9;font:700 14px Poppins,sans-serif;cursor:pointer}.zl-box button:hover{background:#0a8de8;color:#fff}.zl-sw{position:fixed;left:12px;bottom:12px;z-index:900;border:1px solid #cfe0f7;border-radius:999px;background:#fff;color:#0a63c9;font:700 12px Poppins,sans-serif;padding:8px 12px;cursor:pointer;box-shadow:0 6px 16px #0003}";
    document.head.appendChild(css);
    if (lang) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "zl-sw"; b.dataset.notr = "";
      b.textContent = lang === "en" ? "🌐 EN · USD" : "🌐 ID · Rp";
      b.onclick = () => pick(lang === "en" ? "id" : "en");
      return document.body.appendChild(b);
    }
    const o = document.createElement("div");
    o.className = "zl-ov"; o.dataset.notr = "";
    o.innerHTML = '<div class="zl-box"><h3>Where are you from?</h3><p>Kamu dari mana?</p><button type="button" data-l="id">🇮🇩 Indonesia</button><button type="button" data-l="en">🌎 International (America / Europe)</button></div>';
    o.onclick = (e) => { const b = e.target.closest("[data-l]"); if (b) pick(b.dataset.l); };
    document.body.appendChild(o);
  }
  ui();
  if (lang !== "en") return;
  document.documentElement.lang = "en";

  const DICT = {
    "Beranda":"Home","Gratis":"Free","🎁 100% tanpa bayar":"🎁 100% free of charge","Ambil Gratis":"Get for Free","Cek Pesanan":"My Orders","Bantuan":"Help","Gabung Discord":"Join Discord","TOKO MINECRAFT":"MINECRAFT STORE","TERBAIK DI":"BEST IN","Semua kebutuhan Minecraft ada di sini.":"Everything for Minecraft is here.","Cari":"Search","BELI SEKARANG ›":"BUY NOW ›","Beli Sekarang":"Buy Now","Belanja sekarang ›":"Shop now ›","Gulir":"Scroll","Order otomatis":"Auto order","Bayar instan":"Instant payment","Produk Paling Laku":"Best Sellers","PALING DIMINATI":"MOST WANTED","PRODUK TERLARIS":"TOP PRODUCTS","Pilih produkmu":"Choose your product","Kategori":"Categories","Semua Produk":"All Products","Semua":"All","Cara belanja":"How to shop","Pertanyaan umum":"FAQ","Masuk":"Sign in","Daftar":"Sign up","Login":"Login","Nama":"Name","Tutup":"Close","Salin":"Copy","Gunakan":"Apply","Bayar":"Pay","Selesai":"Done","Data":"Details","Total yang harus dibayar":"Total to pay","Biaya admin":"Admin fee","ID Pesanan":"Order ID","Menunggu pembayaran…":"Waiting for payment…","Menunggu pembayaran":"Waiting for payment","Kedaluwarsa":"Expired","Deskripsi:":"Description:","Tersedia":"Available","Stok habis":"Sold out","Tambahan":"Add-ons","💬 Tanya Admin":"💬 Ask Admin",
    "Bayar pakai QRIS":"Pay with QRIS","⚡ Order otomatis 24/7":"⚡ Auto order 24/7","🔒 Bayar aman via QRIS":"🔒 Secure QRIS payment","🎮 Akun, skin, server, plugin & mod Minecraft":"🎮 Minecraft accounts, skins, servers, plugins & mods","💬 Admin siap bantu lewat WhatsApp":"💬 Admin ready to help on WhatsApp","Pilihan favorit pembeli ZayyStore — stok terbatas, siapa cepat dia dapat.":"ZayyStore buyers' favorites. Limited stock, first come, first served.","BELANJA PER KATEGORI":"SHOP BY CATEGORY","Mau cari apa hari ini?":"What are you looking for today?","KENAPA ZAYYSTORE":"WHY ZAYYSTORE","Belanja jadi gampang":"Shopping made easy","Pengiriman otomatis":"Automatic delivery","Produk Proses Instant dikirim begitu pembayaran terkonfirmasi, 24 jam sehari.":"Instant products are sent as soon as payment is confirmed, 24 hours a day.","Satu QR untuk semua e-wallet & m-banking: GoPay, OVO, DANA, ShopeePay, dan lainnya.":"One QR for Indonesian e-wallets and mobile banking: GoPay, OVO, DANA, ShopeePay and more.","Harga & pembayaran aman":"Safe prices & payment","Harga dihitung ulang di server dan status lunas diverifikasi langsung ke penyedia pembayaran.":"Prices are recalculated on the server and payment is verified with the payment provider.","Terkirim ke layar & Gmail":"Delivered on screen & Gmail","Detail produk langsung tampil setelah bayar dan dikirim juga ke email tujuanmu.":"Product details appear right after payment and are also emailed to you.","Admin mudah dihubungi":"Easy to reach admin","Ada pertanyaan? Chat admin lewat WhatsApp atau gabung server Discord kami.":"Questions? Chat the admin on WhatsApp or join our Discord.","ORDER OTOMATIS 24/7":"AUTO ORDER 24/7","Pilih produk":"Choose a product","Tekan Beli Sekarang, isi data, pakai kode promo kalau ada.":"Press Buy Now, fill in your details, add a promo code if you have one.","Isi data":"Fill in details","Login akun, lalu cukup isi Gmail tujuan pengiriman.":"Sign in, then enter the delivery Gmail.","Scan QRIS dengan m-banking atau e-wallet.":"Scan the QRIS with mobile banking or an e-wallet.","Terima otomatis":"Receive automatically","Detail produk muncul langsung & dikirim ke email.":"Product details show up instantly and are emailed.","BUTUH BANTUAN?":"NEED HELP?","Bagaimana cara membeli?":"How do I buy?","Kenapa harus login dulu?":"Why do I need to sign in?","Apa arti PROSES INSTANT dan PEMBUATAN CEPAT?":"What do INSTANT and FAST CREATION mean?","Pembayaran apa yang tersedia?":"Which payment methods are available?","Pesanan belum masuk, harus bagaimana?":"My order hasn't arrived, what now?","Siap upgrade Minecraft-mu?":"Ready to upgrade your Minecraft?","Pilih produk, bayar pakai QRIS, dan terima otomatis.":"Choose, pay with QRIS, receive automatically.","Jangan ketinggalan update!":"Don't miss updates!","Join server discord kami!":"Join our Discord server!","Hubungi Admin Whatsapp":"Contact Admin on WhatsApp","chat langsung dengan customer service!":"chat directly with customer service!","Toko Minecraft digital: akun, skin, server, plugin, dan mod dengan pembayaran QRIS otomatis.":"Digital Minecraft store: accounts, skins, servers, plugins and mods with automatic QRIS payment.","Cara Pembelian":"How to Buy","Syarat & Ketentuan":"Terms & Conditions","Pembayaran":"Payment","© 2026 ZayyStore. Semua hak dilindungi.":"© 2026 ZayyStore. All rights reserved.","INDONESIA":"INDONESIA","QRIS":"QRIS","ZAYYSTORE":"ZAYYSTORE","ZayyStore":"ZayyStore","Lengkapi Data Anda":"Complete your details","Pastikan data benar sebelum melanjutkan pembayaran.":"Check your details before paying.","Nama Penerima":"Recipient name","Nama penerima wajib diisi":"Recipient name is required","Email yang valid wajib diisi":"A valid email is required","Nomor Whatsapp Aktif":"Active WhatsApp number","Nomor Whatsapp aktif wajib diisi":"An active WhatsApp number is required","Kode Voucher (bila ada)":"Voucher code (if any)","Konfirmasi & Pembayaran":"Confirm & Pay","Periksa pesananmu, lalu bayar.":"Review your order, then pay.","Ringkasan Pesanan":"Order summary","Metode Pembayaran":"Payment method","Selesaikan":"Complete your","pembayaran":"payment","⬇ Simpan gambar QR":"⬇ Save QR image","⏱ Bayar sebelum habis":"⏱ Pay before it expires","Simulasikan bayar":"Simulate payment","← Kembali":"← Back"
  };
  const ID = /[A-Za-z]{2}/;
  const SKIP = "[data-notr],#novaType,script,style,textarea,code,#deliveryList,.ck-item .tx p,.ck-item .tx small";
  const KEEP_RP = ".qp-total,.qp-rows b"; // nominal QRIS tetap rupiah, harus dibayar persis
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem("zs_tr") || "{}"); } catch {}
  const seen = new WeakMap(), queue = new Map();
  let busy = 0, saver;

  const usd = (s) => s.replace(/Rp\.?\s?(\d{1,3}(?:\.\d{3})+|\d+)/g, (m, n) => "$" + (Number(n.replace(/\./g, "")) / RATE).toFixed(2));

  function pump() {
    while (busy < 4 && queue.size) {
      const [text, jobs] = queue.entries().next().value;
      queue.delete(text); busy++;
      fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=id&tl=en&dt=t&q=" + encodeURIComponent(text))
        .then((r) => r.json())
        .then((j) => {
          cache[text] = j[0].map((x) => x[0]).join("");
          jobs.forEach((f) => f(cache[text]));
          clearTimeout(saver); saver = setTimeout(() => { try { localStorage.setItem("zs_tr", JSON.stringify(cache)); } catch {} }, 800);
        })
        .catch(() => {})
        .finally(() => { busy--; pump(); });
    }
  }

  function tr(raw, el, apply) {
    const text = raw.trim();
    if (!text) return;
    const money = el.closest(KEEP_RP) ? (s) => s : usd;
    const put = (s) => apply(raw.replace(text, () => money(s)));
    const hit = DICT[text] || cache[text];
    if (hit) return put(hit);
    // harga, email, dan teks tanpa kata tidak dikirim ke penerjemah
    if (!ID.test(text.replace(/Rp/g, "")) || text.includes("@") || text.length > 1500) return put(text);
    put(text);
    (queue.get(text) || queue.set(text, []).get(text)).push(put);
  }

  function node(n) {
    const el = n.parentElement;
    if (!el || el.closest(SKIP) || seen.get(n) === n.nodeValue) return;
    const orig = n.nodeValue;
    seen.set(n, orig);
    let shown = orig;
    tr(orig, el, (v) => { if (n.nodeValue === shown) { shown = v; seen.set(n, v); n.nodeValue = v; } });
  }
  function attrs(el) {
    if (el.closest("[data-notr]")) return;
    for (const a of ["placeholder", "title", "aria-label"]) {
      const v = el.getAttribute(a);
      if (!v || el["zs_" + a] === v) continue;
      el["zs_" + a] = v;
      tr(v, el, (s) => { el["zs_" + a] = s; el.setAttribute(a, s); });
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return node(root);
    if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) node(n);
    attrs(root);
    root.querySelectorAll("[placeholder],[title],[aria-label]").forEach(attrs);
  }
  const run = () => {
    walk(document.body);
    new MutationObserver((list) => {
      list.forEach((m) => m.type === "childList" ? m.addedNodes.forEach(walk) : walk(m.target));
      pump();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    const form = document.querySelector(".bl-pay");
    if (form) {
      const p = document.createElement("p");
      p.dataset.notr = ""; p.style.cssText = "font-size:12px;color:#b45309;margin:8px 0 0";
      p.textContent = "Payment is currently QRIS only, charged in Indonesian Rupiah (IDR). USD prices are estimates.";
      form.appendChild(p);
    }
    pump();
  };
  run();
})();
