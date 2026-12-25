/* ZayyStore — efek animasi (aman dihapus). */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  document.documentElement.classList.add("fx");

  /* muncul saat discroll */
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    e.target.classList.remove("fx-pre"); e.target.classList.add("fx-in");
  }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  const watch = (el, i = 0) => {
    if (!el || el.dataset.fx) return;
    el.dataset.fx = "1"; el.style.setProperty("--fxd", Math.min(i, 8) * 0.07 + "s");
    el.classList.add("fx-pre"); io.observe(el);
  };
  const scan = () => {
    document.querySelectorAll(".collab-banner,.sv-head,.sv-hot-head,.sv-tabs,.how-card,.newsletter").forEach((el, i) => watch(el, 0));
    document.querySelectorAll(".product-grid").forEach((g) => [...g.children].forEach((c, i) => watch(c, i % 4)));
  };
  scan();
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
})();
