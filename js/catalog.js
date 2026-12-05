/* OLAF v2 catalogue: filter, sort and search the same product list the old site uses. */
(() => {
  "use strict";
  const V = window.V2;
  const { $, $$, esc, num, icon } = V;
  V.renderHeader("products");
  V.renderFooter();
  $("[data-search-icon]").outerHTML = icon("search");

  const PAGE = 24;
  const PRICES = [
    ["all", "ทุกราคา", () => true],
    ["under50", "ไม่เกิน ฿50", (p) => p <= 50],
    ["50to100", "฿50 – ฿100", (p) => p > 50 && p <= 100],
    ["under100", "ไม่เกิน ฿100", (p) => p <= 100],
    ["100to300", "฿100 – ฿300", (p) => p > 100 && p <= 300],
    ["over300", "มากกว่า ฿300", (p) => p > 300]
  ];
  const params = new URLSearchParams(location.search);
  const state = {
    category: params.get("category") || "all",
    tag: params.get("tag") || "",
    q: params.get("search") || "",
    price: PRICES.some(([k]) => k === params.get("price")) ? params.get("price") : "all",
    sort: params.get("sort") || "default",
    stock: params.get("stock") === "1",
    shown: PAGE
  };
  let all = [];

  const norm = (s) => String(s || "").toLowerCase().normalize("NFKC").replace(/\s+/g, " ").trim();

  function syncUrl() {
    const p = new URLSearchParams();
    if (state.category !== "all") p.set("category", state.category);
    if (state.tag) p.set("tag", state.tag);
    if (state.q) p.set("search", state.q);
    if (state.price !== "all") p.set("price", state.price);
    if (state.sort !== "default") p.set("sort", state.sort);
    if (state.stock) p.set("stock", "1");
    history.replaceState(null, "", `${location.pathname}${p.toString() ? `?${p}` : ""}`);
  }

  function matches(p, skip = "") {
    if (skip !== "category" && state.category !== "all" && p.category !== state.category) return false;
    if (skip !== "tag" && state.tag && !V.hasTag(p, state.tag)) return false;
    if (state.q) {
      const hay = norm([p.name, p.publisher, ...(p.tags || [])].join(" "));
      if (!norm(state.q).split(" ").every((w) => hay.includes(w))) return false;
    }
    if (skip !== "price") { const fn = PRICES.find(([k]) => k === state.price)?.[2]; if (fn && !fn(Number(p.price || 0))) return false; }
    if (state.stock && Number(p.stock || 0) <= 0) return false;
    return true;
  }

  function sorted(list) {
    const by = {
      discount: (a, b) => V.discountOf(b) - V.discountOf(a),
      sold: (a, b) => Number(b.sold || 0) - Number(a.sold || 0),
      priceAsc: (a, b) => Number(a.price) - Number(b.price),
      priceDesc: (a, b) => Number(b.price) - Number(a.price),
      name: (a, b) => String(a.name).localeCompare(String(b.name), "th")
    }[state.sort];
    const out = by ? [...list].sort(by) : [...list];
    // keep sold-out items last, like a real shelf
    return out.sort((a, b) => (Number(b.stock) > 0) - (Number(a.stock) > 0));
  }

  function renderFilters() {
    const catCounts = {};
    all.filter((p) => matches(p, "category")).forEach((p) => { catCounts[p.category] = (catCounts[p.category] || 0) + 1; });
    const total = Object.values(catCounts).reduce((a, b) => a + b, 0);
    const cats = [["all", "ทั้งหมด", total], ...Object.keys(V.CATS).filter((k) => catCounts[k] || state.category === k).map((k) => [k, V.catLabel(k), catCounts[k] || 0])];
    $("[data-f-cat]").innerHTML = cats.map(([k, l, n]) => `<li><button class="f-opt" type="button" data-cat="${k}" aria-pressed="${state.category === k}"><span>${esc(l)}</span><em>${num(n)}</em></button></li>`).join("");
    const tags = V.GENRES.map(([name]) => [name, all.filter((p) => matches(p, "tag") && V.hasTag(p, name)).length]).filter(([name, n]) => n > 0 || state.tag === name);
    $("[data-f-tag]").innerHTML = tags.map(([name, n]) => `<li><button class="chip" type="button" data-tag="${esc(name)}" aria-pressed="${state.tag === name}">${esc(name === "ผู้เล่นหลายคน" ? "เล่นกับเพื่อน" : name)} <small style="opacity:.6">${num(n)}</small></button></li>`).join("");
    $("[data-f-price]").innerHTML = PRICES.map(([k, l]) => `<li><button class="f-opt" type="button" data-price="${k}" aria-pressed="${state.price === k}"><span>${l}</span></button></li>`).join("");
    $("[data-f-stock]").checked = state.stock;
    $("[data-q]").value = state.q;
    $("[data-sort]").value = state.sort;
    const chips = [];
    if (state.category !== "all") chips.push(["category", V.catLabel(state.category)]);
    if (state.tag) chips.push(["tag", state.tag === "ผู้เล่นหลายคน" ? "เล่นกับเพื่อน" : state.tag]);
    if (state.q) chips.push(["q", `“${state.q}”`]);
    if (state.price !== "all") chips.push(["price", PRICES.find(([k]) => k === state.price)[1]]);
    if (state.stock) chips.push(["stock", "มีของ"]);
    $("[data-active]").innerHTML = chips.map(([k, l]) => `<button type="button" data-clear="${k}" aria-label="ล้างตัวกรอง ${esc(l)}">${esc(l)} ${icon("close")}</button>`).join("")
      + (chips.length > 1 ? '<button type="button" data-clear="all">ล้างทั้งหมด</button>' : "");
  }

  function render() {
    const list = sorted(all.filter((p) => matches(p)));
    $("[data-count]").textContent = `${num(list.length)} รายการ`;
    $("[data-grid]").innerHTML = list.length ? list.slice(0, state.shown).map(V.cardHtml).join("")
      : `<div class="empty" style="grid-column:1/-1">ไม่พบเกมที่ตรงกับตัวกรอง ลองลบตัวกรองบางอัน หรือค้นด้วยคำที่สั้นลง</div>`;
    $("[data-more]").hidden = list.length <= state.shown;
    $("[data-more]").textContent = `แสดงเพิ่ม (${num(list.length - state.shown)} รายการ)`;
    renderFilters();
    syncUrl();
  }

  const update = (patch) => { Object.assign(state, patch, { shown: PAGE }); render(); };

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-cat],[data-tag],[data-price],[data-clear],[data-more],[data-open-filters],[data-close-filters]");
    if (!t) return;
    if (t.dataset.cat) update({ category: t.dataset.cat });
    else if (t.dataset.tag !== undefined && t.matches("[data-tag]")) update({ tag: state.tag === t.dataset.tag ? "" : t.dataset.tag });
    else if (t.dataset.price) update({ price: t.dataset.price });
    else if (t.dataset.clear) {
      const RESET = { category: "all", tag: "", q: "", price: "all", stock: false };
      const k = t.dataset.clear;
      update(k === "all" ? RESET : { [k]: RESET[k] });
    } else if (t.matches("[data-more]")) { state.shown += PAGE; render(); }
    else if (t.matches("[data-open-filters]")) $("#filters").classList.add("is-open");
    else if (t.matches("[data-close-filters]")) $("#filters").classList.remove("is-open");
  });
  $("[data-f-stock]").addEventListener("change", (e) => update({ stock: e.target.checked }));
  $("[data-sort]").addEventListener("change", (e) => update({ sort: e.target.value }));
  let qt;
  $("[data-q]").addEventListener("input", (e) => { clearTimeout(qt); qt = setTimeout(() => update({ q: e.target.value.trim() }), 180); });

  V.loadCatalog().then((list) => {
    all = list;
    const games = list.filter((p) => !V.isExtra(p.category)).length;
    $("[data-summary]").textContent = `${num(games)} เกม และ ${num(list.length - games)} โปรแกรม พร้อมราคาและสต็อกล่าสุด`;
    render();
  });
})();
