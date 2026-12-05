/* OLAF v2 core: shared helpers, header/footer, catalogue loading, auth state.
   Talks to the existing backend only through the original globals:
   OlafProducts, OlafOrders, OlafStoreSettings, OlafStore, OlafExtraProducts. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clean = (v) => window.OlafText?.clean?.(v) ?? String(v ?? "").replace(/\s+/g, " ").trim();
  const baht = (n) => new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(Number(n) || 0);
  const num = (n) => new Intl.NumberFormat("th-TH").format(Math.floor(Number(n) || 0));
  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(location.hostname);

  /* ---------- icons (inline, no CDN) ---------- */
  const PATHS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    bag: '<path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M16 12.5h2M3 9h14a2 2 0 0 0 0-4H6"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
    gamepad: '<rect x="2" y="7" width="20" height="11" rx="4"/><path d="M7 11v3M5.5 12.5h3M15 12h.01M18 13h.01"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
    window: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M12 9v11"/>',
    coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M9 15v2c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.7-2.7-3-6-3"/>',
    gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10 3 7.5 4 9 8 12 8Zm0 0s2-5 4.5-4S15 8 12 8Z"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 15h.01M15 9h.01M9 15h.01"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
    box: '<path d="M3 7l9-4 9 4-9 4-9-4Z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>'
  };
  const icon = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name] || ""}</svg>`;

  /* ---------- categories ---------- */
  const CATS = {
    offline: { label: "ไอดีออฟไลน์", short: "Offline", hint: "เล่นออฟไลน์ ราคาประหยัด", icon: "gamepad" },
    "steam-account": { label: "ไอดียกเมล", short: "ยกเมล", hint: "เปลี่ยนอีเมลเป็นของคุณได้", icon: "mail" },
    "steam-key": { label: "CD-Key", short: "CD-Key", hint: "คีย์เกมเติมเข้าบัญชีของคุณ", icon: "key" },
    windows: { label: "โปรแกรม", short: "โปรแกรม", hint: "Windows, Office, Adobe", icon: "window" },
    bundle: { label: "แพ็กรวม", short: "แพ็ก", hint: "หลายเกมในชิ้นเดียว", icon: "box" },
    "minecraft-account": { label: "Minecraft ไอดี", short: "Minecraft", hint: "บัญชี Minecraft", icon: "gamepad" },
    "minecraft-key": { label: "Minecraft Key", short: "Minecraft", hint: "คีย์ Minecraft", icon: "key" },
    rockstar: { label: "Rockstar", short: "Rockstar", hint: "บัญชี Rockstar", icon: "gamepad" }
  };
  const catLabel = (id) => CATS[id]?.label || clean(id) || "สินค้า";
  const isExtra = (id) => window.OlafExtraProducts?.isExtraCategory?.(id) ?? ["windows", "minecraft-account", "minecraft-key", "rockstar"].includes(id);


  /* ---------- genre tags (aliases mirror the old catalogue's Thai/English tags) ---------- */
  const GENRES = [
    ["แอ็กชัน", ["action", "แอ็กชัน", "แอ็คชัน", "แอ็คชั่น", "แอ็กชั่น"]],
    ["ผจญภัย", ["adventure", "ผจญภัย"]],
    ["สวมบทบาท", ["rpg", "role-playing", "สวมบทบาท", "เกมสวมบทบาท"]],
    ["จำลองสถานการณ์", ["simulation", "จำลองสถานการณ์"]],
    ["ผู้เล่นหลายคน", ["multi-player", "multiplayer", "ผู้เล่นหลายคน"]],
    ["อินดี้", ["indie", "อินดี้"]],
    ["แข่งรถ", ["racing", "แข่งรถ", "แข่งความเร็ว"]],
    ["กลยุทธ์", ["strategy", "กลยุทธ์", "วางแผน"]],
    ["เอาชีวิตรอด", ["survival", "เอาชีวิตรอด"]],
    ["สยองขวัญ", ["horror", "สยองขวัญ"]],
    ["กีฬา", ["sports", "กีฬา"]],
    ["ต่อสู้", ["fighting", "ต่อสู้"]],
    ["เล่นสบาย ๆ", ["casual", "แคชชวล", "เล่นสบาย"]]
  ];
  const norm = (t) => String(t || "").trim().toLowerCase();
  function hasTag(p, tag) {
    const want = norm(tag);
    if (!want) return true;
    const aliases = (GENRES.find(([name]) => norm(name) === want)?.[1] || [want]).map(norm);
    return (Array.isArray(p.tags) ? p.tags : []).some((t) => aliases.includes(norm(t)));
  }

  /* ---------- product helpers ---------- */
  const productUrl = (p) => `/v2/product.html?id=${encodeURIComponent(p.id)}`;
  const discountOf = (p) => {
    const price = Number(p.price || 0), was = Number(p.compareAt || 0);
    return was > price && price >= 0 ? Math.round((1 - price / was) * 100) : 0;
  };
  const stockState = (p) => {
    const s = Number(p.stock || 0);
    if (p.supplierProduct) return s > 0 ? { label: "พร้อมส่ง", cls: "" } : { label: "สินค้าหมด", cls: "is-out" };
    if (s > 10) return { label: "พร้อมส่ง", cls: "" };
    if (s > 0) return { label: `เหลือ ${s} ชิ้น`, cls: "is-low" };
    return { label: "สินค้าหมด", cls: "is-out" };
  };
  const imgOf = (p) => p.image || p.heroImage || (Array.isArray(p.gallery) && p.gallery[0]) || "/assets/placeholder.svg";
  const heroOf = (p) => p.heroImage || (Array.isArray(p.gallery) && p.gallery[0]) || p.image || "/assets/placeholder.svg";
  const ageLocked = (p) => Boolean(p.ageLocked);

  function priceHtml(p) {
    const off = discountOf(p);
    return `<div class="price">${off ? `<span class="price-off">-${off}%</span><span class="price-was">${baht(p.compareAt)}</span>` : ""}<span class="price-now">${Number(p.price) > 0 ? baht(p.price) : "ฟรี"}</span></div>`;
  }

  function cardHtml(p) {
    const st = stockState(p);
    const age = ageLocked(p);
    return `<a class="card${st.cls === "is-out" ? " is-out" : ""}${age ? " is-age" : ""}" href="${productUrl(p)}">
      <div class="card-media"><img src="${esc(imgOf(p))}" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/assets/placeholder.svg'">
        <span class="card-kind">${esc(CATS[p.category]?.short || catLabel(p.category))}</span>${age ? '<span class="card-18">18+</span>' : ""}</div>
      <div class="card-body"><span class="card-title">${esc(clean(p.name))}</span>
        ${priceHtml(p)}<span class="stock ${st.cls}">${st.label}</span></div></a>`;
  }

  /* ---------- catalogue (same merge rules as the old app.js) ---------- */
  const productsEndpoint = isLocal ? "/assets/products-index.json?v=20260903-product-gallery-v118" : "/api/products-index?v=20260903-product-gallery-v118";
  const DETAIL_FIELDS = ["delivery", "warranty", "description", "gallery", "platformLinks", "featureBlocks", "detailSections", "steamRelatedLinks", "systemRequirements", "sourceMetadata"];

  async function fetchJsonProducts() {
    const r = await fetch(productsEndpoint, { cache: "default" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    if (Array.isArray(j?.products)) return j;
    if (Array.isArray(j)) return { products: j };
    throw new Error("Invalid products JSON payload");
  }

  function mergeCatalog(jsonProducts = [], online = []) {
    const live = (online || []).filter(Boolean);
    const fallback = (jsonProducts || []).filter(Boolean);
    const byId = new Map(fallback.map((p) => [String(p?.id || ""), p]));
    const list = live.length ? live.map((p) => {
      const f = byId.get(String(p?.id || ""));
      if (!f) return p;
      const m = { ...f, ...p };
      DETAIL_FIELDS.forEach((k) => {
        const v = p[k], fv = f[k];
        const emptyArr = Array.isArray(v) && !v.length;
        const emptyObj = v && typeof v === "object" && !Array.isArray(v) ? Object.values(v).every((x) => !Array.isArray(x) || !x.length) : false;
        const moreShots = k === "gallery" && Array.isArray(fv) && fv.length > (Array.isArray(v) ? v.length : 0);
        if (v == null || v === "" || emptyArr || emptyObj || moreShots) m[k] = fv;
      });
      return m;
    }) : fallback;
    return list.filter((p) => p?.id && p.isActive !== false).sort((a, b) => {
      const sa = Number(a.sortOrder ?? a.sort_order ?? 0), sb = Number(b.sortOrder ?? b.sort_order ?? 0);
      return sa !== sb ? sa - sb : String(a.name || "").localeCompare(String(b.name || ""), "th");
    });
  }

  let catalogPromise = null;
  function loadCatalog() {
    if (catalogPromise) return catalogPromise;
    catalogPromise = (async () => {
      let products = [];
      try {
        const jsonP = fetchJsonProducts().catch(() => null);
        if (!window.OlafProducts?.fetchActiveProducts) throw new Error("Supabase product client is not ready");
        const online = await window.OlafProducts.fetchActiveProducts({ forceRefresh: true });
        if (!online.length) throw new Error("Supabase returned no active products");
        products = mergeCatalog((await jsonP)?.products, online);
      } catch (e) {
        console.warn("Live catalogue unavailable; using JSON", e);
        try { products = mergeCatalog((await fetchJsonProducts()).products, []); } catch { products = []; }
      }
      const extras = window.OlafExtraProducts?.mergeProducts?.(products) || [];
      const all = [...new Map([...products, ...extras].map((p) => [String(p.id), p])).values()];
      return all.map((p) => window.OlafAgeGate?.protect?.(p) || p);
    })();
    return catalogPromise;
  }

  let settingsPromise = null;
  function loadStore() {
    if (!settingsPromise) {
      settingsPromise = (async () => {
        if (!window.OlafStoreSettings?.fetchStoreSettings) return {};
        try { return await window.OlafStoreSettings.fetchStoreSettings({ forceRefresh: true }) || {}; } catch { return {}; }
      })();
    }
    return settingsPromise;
  }

  /* ---------- auth ---------- */
  async function currentUser() {
    try { await window.OlafStore?.ready; } catch {}
    return window.OlafStore?.currentUser?.() || null;
  }
  const loginUrl = () => `/login.html?return=${encodeURIComponent(location.pathname.replace(/^\//, "") + location.search)}`;

  /* ---------- toast ---------- */
  function toast(message, tone = "", ms = 4500) {
    let box = $(".toasts");
    if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("aria-live", "polite"); document.body.append(box); }
    const t = document.createElement("div");
    t.className = `toast ${tone === "bad" ? "is-bad" : tone === "ok" ? "is-ok" : ""}`;
    t.innerHTML = icon(tone === "bad" ? "alert" : "check") + `<span>${esc(message)}</span>`;
    box.append(t);
    setTimeout(() => t.remove(), ms);
  }

  /* ---------- header / footer ---------- */
  const NAV = [
    ["/v2/", "หน้าแรก", "home"],
    ["/v2/products.html", "เกมทั้งหมด", "products"],
    ["/rentals.html", "เช่าเกม", "rentals"],
    ["/more-products.html", "โปรแกรม", "software"],
    ["/v2/topup.html", "เติม Point", "topup"],
    ["/free-games.html", "เกมแจกฟรี", "free"]
  ];

  function renderHeader(active) {
    const host = $("#hdr");
    if (!host) return;
    host.className = "hdr";
    host.innerHTML = `<div class="wrap hdr-in">
      <button class="icon-btn menu-toggle" type="button" aria-label="เปิดเมนู" data-menu-open>${icon("menu")}</button>
      <a class="logo" href="/v2/" aria-label="OLAF SHOP หน้าแรก"><span class="logo-mark">O</span><strong>OLAF SHOP</strong></a>
      <nav class="nav" aria-label="เมนูหลัก">${NAV.map(([h, l, k]) => `<a href="${h}"${k === active ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
      <form class="hdr-search" action="/v2/products.html" role="search">${icon("search")}<label class="sr-only" for="hdr-q">ค้นหาเกม</label><input id="hdr-q" name="search" type="search" placeholder="ค้นหาเกม…" autocomplete="off"></form>
      <div class="hdr-actions"><a class="icon-btn hdr-search-mobile" href="/v2/products.html" aria-label="ค้นหาเกม">${icon("search")}</a><div class="acct" data-acct><a class="btn btn-ghost" href="${loginUrl()}" style="min-height:42px">เข้าสู่ระบบ</a></div></div>
    </div>`;
    const drawer = document.createElement("div");
    drawer.className = "drawer";
    drawer.innerHTML = `<div class="drawer-bg" data-menu-close></div><nav class="drawer-panel" aria-label="เมนู">
      <button class="icon-btn" type="button" data-menu-close aria-label="ปิดเมนู" style="justify-self:end">${icon("close")}</button>
      ${NAV.map(([h, l]) => `<a href="${h}">${l}</a>`).join("")}<a href="/free-random.html">สุ่มเกม</a><a href="/profile.html#inventory">คลังสินค้าของฉัน</a></nav>`;
    document.body.append(drawer);
    $("[data-menu-open]", host).addEventListener("click", () => drawer.classList.add("is-open"));
    $$("[data-menu-close]", drawer).forEach((b) => b.addEventListener("click", () => drawer.classList.remove("is-open")));
    const q = new URLSearchParams(location.search).get("search");
    if (q) $("#hdr-q").value = q;
    renderAccount();
  }

  async function renderAccount() {
    const slot = $("[data-acct]");
    if (!slot) return;
    const user = await currentUser();
    if (!user) return;
    const name = clean(user.displayName || user.username || user.email || "สมาชิก");
    slot.innerHTML = `<button class="acct-btn" type="button" aria-expanded="false" aria-haspopup="true"><span class="label">${esc(name)}</span><span class="avatar">${esc(name.slice(0, 1).toUpperCase())}</span></button>
      <div class="acct-menu" hidden><div class="who"><small>บัญชีของคุณ</small><b>${esc(name)}</b><small data-acct-points>— Point</small></div>
      <a href="/profile.html#inventory">${icon("box")}คลังสินค้าและออเดอร์</a><a href="/v2/topup.html">${icon("coins")}เติม Point</a><a href="/profile.html">${icon("user")}โปรไฟล์</a>
      <button type="button" data-logout>${icon("logout")}ออกจากระบบ</button></div>`;
    const btn = $(".acct-btn", slot), menu = $(".acct-menu", slot);
    btn.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute("aria-expanded", String(!menu.hidden)); });
    document.addEventListener("click", (e) => { if (!slot.contains(e.target)) { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") menu.hidden = true; });
    $("[data-logout]", slot).addEventListener("click", async () => {
      try { await window.OlafStore?.logout?.(); } catch {}
      location.reload();
    });
    window.OlafOrders?.fetchPointBalance?.().then((w) => { const el = $("[data-acct-points]", slot); if (el) el.textContent = `${num(w.balance)} Point`; }).catch(() => {});
  }

  function renderFooter() {
    const host = $("#ftr");
    if (!host) return;
    host.className = "ftr";
    host.innerHTML = `<div class="wrap"><div class="ftr-in">
      <div><a class="logo" href="/v2/"><span class="logo-mark">O</span><strong>OLAF SHOP</strong></a><p style="margin-top:12px;max-width:42ch">ร้านขายไอดีเกม Steam คีย์เกม และเช่าเกม เปิดให้บริการเวลา 12:00–23:00 น.</p></div>
      <div><h4>ช่วยเหลือ</h4><ul><li><a href="/manual.html">คู่มือการใช้งาน</a></li><li><a href="https://olaf-shop.gitbook.io/manual-olaf-shop/undefined/undefined">ข้อกำหนดและเงื่อนไข</a></li><li><a href="https://www.facebook.com/olafshopv2/" target="_blank" rel="noopener">ติดต่อร้าน</a></li></ul></div>
      <div><h4>ชำระเงินด้วย</h4><div class="ftr-pay"><span>PromptPay</span><span>TrueMoney Wallet</span><span>OLAF Point</span></div></div>
    </div><p class="ftr-copy">© ${new Date().getFullYear()} OLAF SHOP</p></div>`;
  }

  function railControls(rail, prev, next) {
    const step = () => rail.clientWidth * 0.9;
    prev?.addEventListener("click", () => rail.scrollBy({ left: -step(), behavior: "smooth" }));
    next?.addEventListener("click", () => rail.scrollBy({ left: step(), behavior: "smooth" }));
  }

  window.V2 = { GENRES, hasTag, $, $$, esc, clean, baht, num, icon, CATS, catLabel, isExtra, productUrl, discountOf, stockState, imgOf, heroOf, ageLocked, priceHtml, cardHtml, loadCatalog, loadStore, currentUser, loginUrl, toast, renderHeader, renderFooter, railControls };
})();
