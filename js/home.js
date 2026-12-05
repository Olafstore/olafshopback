/* OLAF v2 home */
(() => {
  "use strict";
  const V = window.V2;
  const { $, $$, esc, clean, baht, num, icon } = V;
  V.renderHeader("home");
  V.renderFooter();
  $$("[data-prev]").forEach((b) => (b.innerHTML = icon("left")));
  $$("[data-next]").forEach((b) => (b.innerHTML = icon("right")));

  const SPOT_MS = 7000;

  function spotlight(products) {
    const stage = $("[data-spot-stage]"), list = $("[data-spot-list]"), root = $("[data-spot]");
    const picks = products
      .filter((p) => Number(p.stock) > 0 && !V.ageLocked(p) && !V.isExtra(p.category) && (p.heroImage || p.gallery?.length))
      .sort((a, b) => V.discountOf(b) * 3 + Math.log10(1 + Number(b.sold || 0)) * 10 - (V.discountOf(a) * 3 + Math.log10(1 + Number(a.sold || 0)) * 10))
      .slice(0, 5);
    if (!picks.length) { root.hidden = true; return; }
    stage.classList.remove("skel");
    stage.innerHTML = picks.map((p, i) => `<article class="spot-slide${i ? "" : " is-on"}" aria-hidden="${i ? "true" : "false"}">
      <img src="${esc(V.heroOf(p))}" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async" onerror="this.onerror=null;this.src='${esc(V.imgOf(p))}'">
      <div class="spot-copy"><span class="spot-tag">${esc(V.catLabel(p.category))}</span>
        <h${i ? 2 : 1}>${esc(clean(p.name))}</h${i ? 2 : 1}>
        ${p.publisher ? `<p>${esc(clean(p.publisher))}</p>` : ""}
        ${V.priceHtml(p)}
        <div class="spot-actions"><a class="btn btn-primary" href="${V.productUrl(p)}" ${i ? 'tabindex="-1"' : ""}>ดูรายละเอียด</a></div></div></article>`).join("");
    list.innerHTML = picks.map((p, i) => `<li><button class="spot-item" type="button" aria-current="${i ? "false" : "true"}" data-i="${i}">
      <img src="${esc(V.imgOf(p))}" alt="" loading="lazy"><b>${esc(clean(p.name))}</b></button></li>`).join("");
    root.style.setProperty("--spot-ms", `${SPOT_MS}ms`);
    let cur = 0, timer = null;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (i) => {
      cur = (i + picks.length) % picks.length;
      $$(".spot-slide", stage).forEach((s, k) => {
        s.classList.toggle("is-on", k === cur);
        s.setAttribute("aria-hidden", String(k !== cur));
        $("a", s).tabIndex = k === cur ? 0 : -1;
      });
      $$(".spot-item", list).forEach((b, k) => b.setAttribute("aria-current", String(k === cur)));
    };
    const play = () => { if (reduce) return; clearInterval(timer); timer = setInterval(() => show(cur + 1), SPOT_MS); root.classList.remove("is-paused"); };
    const pause = () => { clearInterval(timer); root.classList.add("is-paused"); };
    list.addEventListener("click", (e) => { const b = e.target.closest(".spot-item"); if (!b) return; show(Number(b.dataset.i)); play(); });
    root.addEventListener("mouseenter", pause);
    root.addEventListener("mouseleave", play);
    root.addEventListener("focusin", pause);
    root.addEventListener("focusout", play);
    play();
  }

  function categories(products) {
    const counts = {};
    products.forEach((p) => { counts[p.category] = (counts[p.category] || 0) + 1; });
    const tiles = [
      ["offline", `/v2/products.html?category=offline`],
      ["steam-account", `/v2/products.html?category=steam-account`],
      ["steam-key", `/v2/products.html?category=steam-key`],
      ["rent", `/rentals.html`],
      ["windows", `/more-products.html`],
      ["topup", `/v2/topup.html`]
    ];
    const extra = { rent: { label: "เช่าเกม", hint: "เล่นตามเวลาที่เลือก", icon: "timer" }, topup: { label: "เติม Point", hint: "เติมไว้ จ่ายได้ทันที", icon: "coins" } };
    $("[data-cats]").innerHTML = tiles.map(([id, href]) => {
      const c = V.CATS[id] || extra[id];
      const n = counts[id];
      return `<li><a class="cat" href="${href}">${icon(c.icon)}<div><strong>${esc(c.label)}</strong><span>${esc(c.hint)}</span></div>${n ? `<em>${num(n)}</em>` : ""}</a></li>`;
    }).join("");
    const genres = V.GENRES.map(([name]) => [name, products.filter((p) => V.hasTag(p, name)).length]).filter(([, n]) => n > 0).slice(0, 9);
    $("[data-genres]").innerHTML = genres.map(([name, n]) => `<li><a class="chip" href="/v2/products.html?tag=${encodeURIComponent(name)}">${esc(name === "ผู้เล่นหลายคน" ? "เล่นกับเพื่อน" : name)}</a></li>`).join("")
      + `<li><a class="chip" href="/free-games.html">${icon("gift")}เกมแจกฟรี</a></li><li><a class="chip" href="/free-random.html">${icon("dice")}สุ่มเกม</a></li>`;
  }

  function rail(key, items) {
    const el = $(`[data-rail="${key}"]`);
    el.innerHTML = items.length ? items.map(V.cardHtml).join("") : '<p class="empty">ยังไม่มีสินค้าในหมวดนี้</p>';
    V.railControls(el, $(`[data-prev="${key}"]`), $(`[data-next="${key}"]`));
  }

  function stats(products) {
    const base = products.filter((p) => !V.isExtra(p.category));
    const sum = (arr, k) => arr.reduce((s, p) => s + Number(p[k] || 0), 0);
    const set = (k, v) => { const el = $(`[data-stat="${k}"]`); if (el) el.textContent = num(v); };
    set("products", base.length);
    set("stock", sum(base, "stock"));
    set("sold", sum(base, "sold"));
    set("accounts", sum(base.filter((p) => p.category === "steam-account"), "stock"));
  }

  const ago = (iso) => {
    const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
    if (!Number.isFinite(s)) return "";
    if (s < 60) return "เมื่อสักครู่";
    if (s < 3600) return `${Math.floor(s / 60)} นาทีที่แล้ว`;
    if (s < 86400) return `${Math.floor(s / 3600)} ชม. ที่แล้ว`;
    return `${Math.floor(s / 86400)} วันที่แล้ว`;
  };

  async function feed() {
    const el = $("[data-feed]");
    try {
      if (!window.OlafOrders?.fetchRecentPublicPurchases) throw new Error("not ready");
      const rows = await window.OlafOrders.fetchRecentPublicPurchases(10);
      el.innerHTML = rows.length ? rows.map((r) => `<li><img src="${esc(r.productImageUrl || "/assets/placeholder.svg")}" alt="" loading="lazy" onerror="this.src='/assets/placeholder.svg'">
        <div><b>${esc(clean(r.productName))}</b><small>${esc(r.buyerNameMasked)}${r.quantity > 1 ? ` · ${r.quantity} ชิ้น` : ""}</small></div><time datetime="${esc(r.createdAt)}">${ago(r.createdAt)}</time></li>`).join("")
        : '<li class="empty" style="display:block">ยังไม่มีรายการ</li>';
    } catch {
      el.innerHTML = '<li class="empty" style="display:block">โหลดรายการล่าสุดไม่ได้ตอนนี้</li>';
    }
  }

  V.loadCatalog().then((all) => {
    const games = all.filter((p) => !V.isExtra(p.category));
    spotlight(games);
    categories(all);
    const inStock = games.filter((p) => Number(p.stock) > 0);
    rail("deals", inStock.filter((p) => V.discountOf(p) > 0).sort((a, b) => V.discountOf(b) - V.discountOf(a)).slice(0, 15));
    const best = [...inStock].sort((a, b) => Number(b.sold || 0) - Number(a.sold || 0)).slice(0, 15);
    const seen = new Set(best.map((p) => p.id));
    rail("best", best);
    rail("cheap", inStock.filter((p) => !seen.has(p.id) && Number(p.price) > 0 && Number(p.price) <= 100).sort((a, b) => V.discountOf(b) - V.discountOf(a) || Number(b.sold || 0) - Number(a.sold || 0)).slice(0, 15));
    stats(all);
  });
  feed();
})();
