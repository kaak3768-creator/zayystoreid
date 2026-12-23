# ZayyStore — pembayaran & pembelian otomatis (Midtrans Snap) di Vercel

## Alur
Pembeli isi data → server membuat transaksi Snap → popup Midtrans → notifikasi ke `/api/webhook` → server cek signature & status → produk dikirim.

## Environment Variables (Vercel → Settings → Environment Variables, lalu Redeploy)
| Nama | Isi |
|---|---|
| `MIDTRANS_SERVER_KEY` | Server Key sandbox |
| `MIDTRANS_CLIENT_KEY` | Client Key sandbox |
| `MIDTRANS_SIGNATURE_KEY` | Signature Secret Key |
| `MIDTRANS_IS_PRODUCTION` | `false` (sandbox) / `true` (asli) |
| `ORDER_SECRET` | teks acak panjang |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | dari Storage → Upstash Redis (wajib) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | login admin |
| `RESEND_API_KEY` / `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `DISCORD_WEBHOOK_URL` | opsional |

## Notification URL
Di dashboard Midtrans (Sandbox), isi Payment Notification URL: `https://DOMAINMU.vercel.app/api/webhook`

## Uji sandbox
Di Vercel, mode sandbox hanya bisa checkout memakai akun admin. Bayar lewat https://simulator.sandbox.midtrans.com/

## Admin Panel
1. Klik **Login** di toko, masuk dengan akun admin (dari env `ADMIN_EMAIL` & `ADMIN_PASSWORD`) → tombol **Admin Panel** muncul di samping tombol Keluar. Pakai password yang kuat.
2. Isi Admin Panel: **Produk** (foto sampul, foto galeri, nama, harga, deskripsi singkat & lengkap, pesan setelah bayar), **List User**, **Riwayat Transaksi** (berhasil / pending / gagal + akun pembeli), **Aktivitas Akun** (terakhir buka web & total kunjungan).
3. Semua data (produk, akun, riwayat) disimpan di Upstash Redis → **Redis wajib** untuk fitur ini.
4. Password pengguna disimpan sebagai hash (scrypt), tidak bisa dilihat; admin bisa **Reset password** bila pengguna lupa.
5. Tombol "Simulasikan pembayaran berhasil" (sandbox) hanya muncul & hanya berfungsi untuk admin.
6. Kode promo: `COUPONS` di `lib/catalog.js`.

## Halaman produk (foto di kiri, deskripsi di kanan)
Saat produk diklik (kartu atau tombol "Lihat detail"), terbuka halaman produk: **foto-foto di kiri** (pilih lewat thumbnail, panah, geser jari, atau tombol ← →; klik foto untuk memperbesar) dan **deskripsi di kanan**, dengan tombol beli yang selalu terlihat. Di HP tampil sebagai lembar dari bawah. Mendukung mode malam, dan link bagikan `?p=idProduk` langsung membuka halaman produk itu.
Diisi lewat Admin Panel → form produk:
- **Foto sampul**: tampil di kartu produk dan jadi foto pertama di halaman produk.
- **Foto dalam produk (galeri)**: maksimal 8, bisa pilih banyak sekaligus, atur urutan dengan ◀ ▶, hapus dengan ✕. Foto otomatis dikecilkan.
- **Deskripsi singkat**: tampil di kartu produk. **Deskripsi lengkap**: tampil di sebelah foto (maks 4000 karakter). Awali baris dengan `-` untuk poin-poin; baris pendek berakhiran `:` jadi judul bagian.
File: `pview.js` + `pview.css` (hapus keduanya beserta barisnya di index.html bila tidak ingin dipakai). Foto disimpan di Redis (`zs:img:<id>` sampul, `zs:gimg:<id>:<kode>` galeri) dan disajikan oleh `api/img.js`.

## Mode tanpa Redis
Produk, akun & Admin Panel **tidak berfungsi** (etalase kosong). **Redis wajib.**

## Uji lokal
`npm run dev:real` (butuh `.env.local` berisi kunci sandbox).

## Fitur tambahan
- **Paket bundling**: Admin Panel → form produk → centang "Paket bundling" (2–6 produk biasa). Kartu otomatis menampilkan isi paket, harga coret, dan "Hemat Rp …".
- **Kode promo**: diatur di `lib/catalog.js` (bagian `COUPONS`). Kode aktif: `WINTER2027` (diskon 10%, sampai 31 Januari 2027).
- **Banner "baru saja membeli"**: menampilkan pembelian NYATA yang sudah lunas (nama disamarkan, mis. `bu***`), muncul tiap 1 menit bergantian. Pesanan sandbox tidak ditampilkan di toko sungguhan. Bila belum ada pembelian, banner tidak muncul.
- Produk bawaan (Server 1GB/2GB/3GB + paket) dibuat otomatis SEKALI saat toko pertama dibuka; setelah itu bebas diubah/dihapus dari Admin Panel.

## Fitur tambahan terbaru (plus.js / plus.css, fx.js / fx.css)
Pencarian langsung (tekan `/`), favorit ♥, tombol ke atas + progress scroll, animasi keranjang, konfeti saat bayar sukses, efek kilau & partikel, tag OG untuk preview link. Hapus `plus.*` / `fx.*` beserta barisnya di index.html bila tidak ingin dipakai.
Putaran ke-3 (more.js / more.css): running text promo, FAQ, urutkan produk, animasi terbang ke keranjang.
Putaran ke-4 (boost.js / boost.css): navigasi bawah HP, bagikan produk (?p=id), skeleton loading, efek suara opsional, judul tab.
Putaran ke-5 (nova.js / nova.css): teks hero mengetik otomatis, section "Kenapa ZayyStore", animasi muncul saat scroll, sorotan cahaya mengikuti kursor di kartu produk, "Terakhir kamu lihat" (tersimpan di browser), filter harga (<25rb / 25–50rb / >50rb) di samping urutkan, rekomendasi "Mungkin kamu suka" di keranjang, dan perbaikan HP: navigasi bawah tidak lagi menutupi tombol bayar. Hapus `nova.*` beserta barisnya di index.html (dan blok `<section id="kenapa">` + `<p class="nova-type">`) bila tidak ingin dipakai.
Putaran ke-6 (nova2.js / nova2.css): kartu "Belanja jadi gampang" berwarna-warni (6 warna gradasi, ikon melayang, nomor besar, kilau saat disentuh), tombol mode malam/siang 🌙☀️ di header (tersimpan di browser), pita ajakan "Siap upgrade Minecraft-mu?", label "Hampir habis — sisa N" bila stok ≤ 5, efek pixel ala Minecraft saat klik tombol, dan parallax halus di hero. Hapus `nova2.*` beserta barisnya di index.html (dan blok bertanda `nova2`, tombol `#novaTheme`) bila tidak ingin dipakai.
Putaran ke-7 (nova3.js / nova3.css): sapaan sesuai jam + titik hijau "order otomatis aktif" di hero, penunjuk gulir, header mengecil saat di-scroll, kartu produk muncul bergantian, langkah "Cara belanja" menyala bergantian, kolom cari di FAQ, dan gelombang sebelum footer. Strip statistik (jumlah produk/kategori) sudah dihapus sesuai permintaan. Hapus `nova3.*` beserta barisnya di index.html (+ `#novaHello`, `.nova-scroll`, `.nova-wave`) bila tidak ingin dipakai.
Putaran ke-8 (nova4.js / nova4.css + manifest.webmanifest + sw.js): kategori berwarna "Mau cari apa hari ini?" (jumlah produk nyata; klik = buka kategori & gulir ke produk), bar keranjang mini yang muncul saat ada isi keranjang, zoom foto produk (klik foto), tombol "📲 Pasang aplikasi" di footer (muncul otomatis bila browser mengizinkan; hanya jalan di https/Vercel), dan pintasan keyboard: `C` keranjang, `N` mode malam, `?` bantuan. Hapus `nova4.*`, `manifest.webmanifest`, `sw.js` beserta barisnya di index.html (+ section `#kategori`) bila tidak ingin dipakai.
