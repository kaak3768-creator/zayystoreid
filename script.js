const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const money = n => Number(n) === 0 ? "Gratis" : "Rp " + Number(n).toLocaleString("id-ID");
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast = (message) => { const el=$("#toast"); el.textContent=message; el.classList.add("show"); clearTimeout(window.toastTimer); window.toastTimer=setTimeout(()=>el.classList.remove("show"),2800); };
const store = {
  get(k, d){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch{ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch{} },
};

/* "Beli Sekarang" -> langsung ke halaman checkout (tanpa keranjang) */
document.addEventListener("click",e=>{
  const btn=e.target.closest(".add-cart"); if(!btn) return;
  if(btn.dataset.soon) return toast("Coming Soon — produk ini segera hadir");
  if(btn.dataset.stock==="0") return toast("Stok habis");
  location.href="checkout.html?id="+encodeURIComponent(btn.dataset.id);
});

/* ===================== FILTER, CARI, UI LAMA ===================== */
$$(".filter").forEach(btn=>btn.addEventListener("click",()=>{
  $$(".filter").forEach(b=>b.classList.remove("active"));btn.classList.add("active");
  const f=btn.dataset.filter;
  $$(".product-card").forEach(card=>card.style.display=(f==="all"||card.dataset.category===f)?"":"none");
}));
$("#loginClose").addEventListener("click",()=>$("#loginModal").classList.remove("open"));
$("#loginModal").addEventListener("click",e=>{if(e.target===$("#loginModal"))$("#loginModal").classList.remove("open")});
$("#mobileMenu").addEventListener("click",()=>$("#nav").classList.toggle("open"));
$$('#nav a').forEach(a=>a.addEventListener('click',()=>$("#nav").classList.remove("open")));
$("#searchToggle").addEventListener("click",()=>{const term=prompt("Cari produk ZayyStore:");if(!term)return;let found=0;$$("#productGrid .product-card").forEach(card=>{const match=card.innerText.toLowerCase().includes(term.toLowerCase());card.style.display=match?"":"none";if(match)found++;});$$(".filter").forEach(b=>b.classList.remove("active"));$("#produk").scrollIntoView({behavior:"smooth"});toast(found?`Ditemukan ${found} produk.`:"Produk tidak ditemukan.");});
$$(".quick-view").forEach(btn=>btn.addEventListener("click",()=>{const card=btn.closest(".product-card");card.querySelector(".add-cart").click();}));
document.addEventListener("keydown", e => { if(e.key==="Escape"){ $("#loginModal").classList.remove("open"); } });

/* ===================== KATEGORI (tab ala toko) ===================== */
const catInfo = id => { for(const c of (window.ZS_CATS||[])){ if(c.id===id) return {c,name:c.name,top:c.id}; for(const s of (c.subs||[])) if(s.id===id) return {c,name:s.name,top:c.id}; } return null; };
const catChip = id => { const i=id&&catInfo(id); return i?`<span class="sv-cat cat-${esc(i.top)}">${tabIcon(i.c)} ${esc(i.name)}</span>`:""; };
const bundleChips = p => {
  const ids=[...new Set((p.bundleCats||[]).filter(Boolean))].sort((a,b)=>(b==="premium")-(a==="premium"));
  return ids.length ? `<div class="sv-cats">${ids.map(catChip).join("")}</div>` : catChip(p.cat);
};
let curCat="all", curSub="";
function applyCat(){
  let shown=0;
  $$("#productGrid .product-card").forEach(card=>{
    const c=card.dataset.cat||"";
    const ok = curCat==="all" || (curSub ? c===curSub : (c===curCat || c.startsWith(curCat+"-")));
    card.style.display=ok?"":"none"; if(ok) shown++;
  });
  const em=$("#catEmpty"); if(em) em.hidden = shown>0 || !$$("#productGrid .product-card").length;
}
function pickCat(id,sub){
  curCat=id; curSub=sub||"";
  $$("#catTabs .filter").forEach(b=>{const on=b.dataset.cat===id; b.classList.toggle("active",on); b.setAttribute("aria-selected",on);});
  const c=(window.ZS_CATS||[]).find(x=>x.id===id), st=$("#subTabs");
  if(c&&c.subs&&c.subs.length){
    st.hidden=false;
    st.innerHTML=[{id:"",name:"Semua Mod"},...c.subs].map(s=>`<button type="button" class="${(s.id===curSub)?"active":""}" data-sub="${esc(s.id)}">${esc(s.name)}</button>`).join("");
  } else { st.hidden=true; st.innerHTML=""; }
  applyCat();
}
const TAB_ICONS={
  all:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  skins:'<rect x="9" y="3" width="6" height="6"/><path d="M6 9h12v7h-3v5H9v-5H6z"/>',
  premium:'<path d="M7 4h10l4 5-9 11L3 9zM3 9h18M9 9l3 11 3-11M7 4l2 5 3-5 3 5 2-5"/>',
  server:'<rect x="4" y="3" width="16" height="5" rx="1"/><rect x="4" y="10" width="16" height="5" rx="1"/><rect x="4" y="17" width="16" height="4" rx="1"/><path d="M7 5.500h.01M7 12.500h.01M7 19h.01"/>',
  plugin:'<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  mod:'<path d="M9 5a2 2 0 0 1 4 0h5v5a2 2 0 0 1 0 4v6h-5a2 2 0 0 0-4 0H4v-6a2 2 0 0 0 0-4V5z"/>',
  minecoins:'<circle cx="12" cy="12" r="9"/><path d="M8 16V8l4 4 4-4v8"/>'
};
const tabIcon=c=>TAB_ICONS[c.id]?`<svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[c.id]}</svg>`:c.icon;
function buildTabs(){
  const cats=window.ZS_CATS||[], box=$("#catTabs"); if(!box||!cats.length) return;
  box.innerHTML=[{id:"all",name:"Semua",icon:"▦"},...cats].map(c=>`<button type="button" role="tab" class="filter sv-tab${c.id===curCat?" active":""}" data-cat="${esc(c.id)}"><i>${tabIcon(c)}</i>${esc(c.name)}</button>`).join("");
  const fc=$("#footCats"); if(fc) fc.innerHTML='<h4>Kategori</h4><a href="#produk" data-cat="all">Semua Produk</a>'+cats.map(c=>`<a href="#produk" data-cat="${esc(c.id)}">${esc(c.name)}</a>`).join("");
  if(!$("#catEmpty")) $("#productGrid").insertAdjacentHTML("afterend",'<div class="empty-cart" id="catEmpty" hidden style="padding:40px 0">📦<b>Belum ada produk di kategori ini</b><small>Coba kategori lain atau cek lagi nanti.</small></div>');
  pickCat(curCat,curSub);
}
document.addEventListener("click",e=>{
  const t=e.target.closest("#catTabs .filter"); if(t){ pickCat(t.dataset.cat,""); return; }
  const s=e.target.closest("#subTabs button"); if(s){ pickCat(curCat,s.dataset.sub); return; }
  const f=e.target.closest("#footCats a[data-cat]"); if(f){ pickCat(f.dataset.cat,""); }
});

/* ===================== PRODUK (dikelola admin) ===================== */
const DEMO={categories:[{id:"premium",name:"Minecraft Premium",icon:"💎"},{id:"skins",name:"Skins",icon:"🧍"},{id:"mod",name:"Mod Premium",icon:"🧩",subs:[{id:"mod-bedrock",name:"Mod Minecraft Bedrock"},{id:"mod-java",name:"Mod Minecraft Java"}]},{id:"server",name:"Server Premium",icon:"🖥️"},{id:"minecoins",name:"Minecoins",icon:"🪙"},{id:"plugin",name:"Plugin Server",icon:"🔌"}],
  products:[["Custom Skin Minecraft",30000,"skins",1],["Bundle Akun Java + Skin",199000,"premium",1],["Server Minecraft 2GB",25000,"server",1],["Plugin EssentialsX Pro",25000,"plugin"],["Mod Dragon (Bedrock)",40000,"mod-bedrock",1],["Mod Tech (Java)",45000,"mod-java"],["320 Minecoins",30000,"minecoins"]].map(([name,price,cat,featured],i)=>({id:"demo"+i,name,price,cat,featured:!!featured,desc:"Contoh tampilan — data asli muncul saat web berjalan di server.",img:null}))};
async function loadProducts(demo){
  const zsRb=n=>n>=1000?String(Number((n/1000).toFixed(1))).replace(".",",")+"rb":money(n);
  const card=(p,hot)=>{
    const en=localStorage.getItem("zs_lang")==="en"&&p.usd>0, cur=en?p.usd:p.price, old=en?p.usdWas:p.was, fm=en?n=>"$"+Number(n).toFixed(2):money, was=old>cur?old:0, pct=was?Math.round((1-cur/was)*100):0, photos=p.gallery&&p.gallery.length?p.gallery.length+(p.img?1:0):0;
    const proc=p.auto
      ?'<span class="zs-proc fast"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg><span class="zs-pt">PROSES INSTANT</span></span>'
      :'<span class="zs-proc quick"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7v5.5l3.5 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg><span class="zs-pt">PEMBUATAN CEPAT</span></span>';
    const stock=p.stock!=null?`<span class="sv-stock${p.stock===0?" out":""}">${p.stock===0?"Habis":"Sisa "+p.stock}</span>`:"";
    const soonTag=p.soon?'<span class="zs-soon">COMING SOON</span>':"";
    return `<article class="product-card sv-card" data-id="${esc(p.id)}" data-cat="${esc(p.cat||"")}"><div class="sv-img g-account${p.img?" has-photo":""}">${soonTag}${hot?'<span class="sv-hot-tag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>TERLARIS</span>':""}${p.bundle?'<span class="sv-bundle">★ PAKET HEMAT</span>':""}${p.img?`<i class="ph-blur" style="background-image:url('${esc(p.img)}')"></i><img class="sv-photo" src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy">`:'<div class="sv-art"><b>ZAYY<br>STORE</b></div>'}${photos?`<span class="pv-photos" title="${photos} foto"><i class="pv-ph-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6.5" width="14" height="11.5" rx="2.6"/><path d="M7.5 3.5H18a3 3 0 0 1 3 3V14.5"/><circle cx="8" cy="10.5" r="1.3"/><path d="m3.6 16 3.9-3.9 3 3 2-2 3.6 3.6"/></svg></i><b>${photos}</b><em>FOTO</em></span>`:""}${pct>0?`<span class="sv-off">-${pct}%</span>`:""}</div><div class="sv-body">${bundleChips(p)}<h3>${esc(p.name)}</h3><p>${esc(p.desc)}</p>${p.bundle?`<ul class="sv-inc">${p.bundle.map(n=>`<li>${esc(n)}</li>`).join("")}</ul>`:""}<button type="button" class="sv-detail pv-open" data-detail="${esc(p.id)}">👁 Lihat detail</button><div class="zs-meta">${proc}</div><div class="sv-price"><div class="sv-was${was||p.price===0?"":" ph"}">${p.price===0?'<span class="sv-free">🎁 100% tanpa bayar</span>':was?`<s>${fm(was)}</s><em>Hemat ${en?fm(was-cur):zsRb(was-cur)}</em>`:"&nbsp;"}</div><div class="sv-now"><strong>${fm(cur)}</strong>${stock}</div></div><button class="add-cart sv-buy${p.stock===0||p.soon?" soldout":""}" data-soon="${p.soon?1:""}" data-id="${esc(p.id)}" data-name="${esc(p.name)}" data-price="${p.price}" data-stock="${p.stock==null?"":p.stock}" aria-label="Beli ${esc(p.name)}">${p.soon?"Segera Hadir":p.stock===0?"Stok Habis":p.price===0?'<span>Ambil Gratis</span>':'<span>Beli Sekarang</span>'}</button></div></article>`;
  };
  const grid=$("#productGrid");
  try{
    const data=demo||await (await fetch("/api/products")).json(); const list=data.products||[];
    window.ZS_LIST=list;window.ZS_CATS=data.categories||[];window.ZS_PROMO=data.promo||null; document.dispatchEvent(new CustomEvent("zs:promo",{detail:window.ZS_PROMO}));
    grid.innerHTML = list.length ? list.map(p=>card(p)).join("")
      : '<div class="empty-cart" style="grid-column:1/-1;padding:40px 0">📦<b>Belum ada produk</b><small>Produk akan muncul setelah admin menambahkannya.</small></div>';
    buildTabs();
    const hotSec=$("#terlaris"), feat=list.filter(p=>p.featured);
    $("#featGrid").innerHTML=feat.map(p=>card(p,true)).join(""); hotSec.hidden=!feat.length;
    if(demo&&!$("#demoNote")) $("#catTabs").insertAdjacentHTML("beforebegin",'<div id="demoNote" class="sv-demo">👀 <b>Mode pratinjau</b> — kamu membuka file langsung dari folder, jadi ini produk CONTOH. Produk asli & pembayaran jalan setelah web di-deploy ke Vercel (atau jalankan <code>node scripts/dev.js</code>).</div>');
  }catch{
    if(location.protocol==="file:" && !demo){ loadProducts(DEMO); return; }
    grid.innerHTML='<div class="empty-cart" style="grid-column:1/-1;padding:40px 0">⚠️<b>Produk gagal dimuat</b><small>Muat ulang halaman.</small></div>';
  }
}
loadProducts();

window.toast = toast;
/* Halaman detail produk (foto di kiri, deskripsi di kanan) ada di pview.js */
