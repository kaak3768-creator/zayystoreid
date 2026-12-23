/* Poster jalan otomatis: isinya digandakan supaya putarannya tidak terputus. */
(() => {
  const box = document.querySelector(".zs-posters");
  if (!box) return;
  const track = document.createElement("div");
  track.className = "zs-track-p";
  const items = [...box.children];
  items.forEach((el) => { el.querySelector("img").loading = "eager"; track.appendChild(el); });
  items.forEach((el) => {
    const c = el.cloneNode(true);
    c.setAttribute("aria-hidden", "true");
    c.tabIndex = -1;
    if (c.id) { c.removeAttribute("id"); c.addEventListener("click", () => el.click()); }
    track.appendChild(c);
  });
  box.appendChild(track);
})();
