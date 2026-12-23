/* Kerumunan blok portal mini: mengelilingi layar dan berganti bentuk acak. */
(() => {
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40";
  document.body.appendChild(cv);
  const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  let W = 0, H = 0;
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  addEventListener("resize", size); size();

  // gambar blok portal 8x8 sekali saja, lalu dipakai ulang
  const sprites = [0, 1, 2].map(() => {
    const s = document.createElement("canvas"); s.width = s.height = 8;
    const c = s.getContext("2d"), col = ["#3b0a78", "#5a12b0", "#7b22d6", "#a24cf0", "#d68cff"];
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { c.fillStyle = col[Math.random() * col.length | 0]; c.fillRect(x, y, 1, 1); }
    return s;
  });

  // setiap bentuk: t (0..1) -> titik di sekitar pusat (-1..1)
  const square = (t) => { const k = (t * 4) % 1, s = t * 4 | 0; return [[k * 2 - 1, -1], [1, k * 2 - 1], [1 - k * 2, 1], [-1, 1 - k * 2]][s % 4]; };
  const shapes = [
    (t) => { const [x, y] = square(t); return [x * .7, y]; },                               // bingkai portal
    (t) => [Math.cos(t * TAU * 3) * t, Math.sin(t * TAU * 3) * t],                          // spiral
    (t) => [Math.cos(t * TAU), Math.sin(t * TAU)],                                          // cincin
    (t) => { const a = t * TAU; return [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; }, // hati
    (t) => [t * 2.4 - 1.2, Math.sin(t * TAU * 2) * .5],                                     // gelombang
    () => [rnd(-1.2, 1.2), rnd(-1.2, 1.2)],                                                 // kerumunan bebas
  ];

  const N = innerWidth < 700 ? 50 : 120;
  const ps = Array.from({ length: N }, (_, i) => ({ t: i / N, x: rnd(0, W), y: rnd(0, H), ox: 0, oy: 0, s: rnd(5, 10), p: rnd(0, TAU), img: sprites[i % 3] }));
  let next = 0, last = 0, path = rnd(0, TAU);
  const morph = () => { const f = shapes[Math.random() * shapes.length | 0]; ps.forEach((p) => { [p.ox, p.oy] = f(p.t); }); };

  const frame = (now) => {
    const dt = Math.min((now - last) / 1000 || 0, .05); last = now;
    if (now > next) { morph(); next = now + rnd(4000, 7000); }
    path += dt * .22;                                       // pusat kerumunan mengelilingi layar
    const cx = W / 2 + Math.cos(path) * W * .36, cy = H / 2 + Math.sin(path) * H * .34;
    const R = Math.min(W, H) * .16, spin = Math.sin(now / 3000) * .5, c = Math.cos(spin), s = Math.sin(spin);
    const ease = 1 - Math.exp(-dt * 1.6);
    g.clearRect(0, 0, W, H); g.globalAlpha = .85; g.imageSmoothingEnabled = false;
    for (const p of ps) {
      const tx = cx + (p.ox * c - p.oy * s) * R + Math.cos(now / 500 + p.p) * 9;
      const ty = cy + (p.ox * s + p.oy * c) * R + Math.sin(now / 600 + p.p) * 9;
      p.x += (tx - p.x) * ease; p.y += (ty - p.y) * ease;
      g.drawImage(p.img, p.x, p.y, p.s, p.s);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
