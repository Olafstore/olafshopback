/* OLAF v2 product page + checkout.
   Order creation is the same as the old product.js:
   - normal items:  OlafOrders.createOrder({productId, quantity, paymentMethod, customerName, packageId, pointsToUse, couponCode, couponSubtotal})
   - 499K items:    OlafSupplierUI.quote(id) then OlafSupplierUI.createCheckout(rawPublic, paymentMethod, pointsToUse)
   Points via OlafOrders.fetchPointBalance, coupons via OlafCoupons.preview. */
(() => {
  "use strict";
  const V = window.V2, P = window.V2Pay;
  const { $, $$, esc, clean, baht, num, icon, toast } = V;
  V.renderHeader("products");
  V.renderFooter();

  const id = new URLSearchParams(location.search).get("id") || "";
  let product = null, packages = [], pkgId = null, qty = 1, store = {};

  const listy = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);

  async function loadProduct() {
    const [catalog, storeSettings] = await Promise.all([V.loadCatalog(), V.loadStore()]);
    store = storeSettings || {};
    const fromList = catalog.find((p) => String(p.id) === id) || null;
    let online = null;
    try { online = await window.OlafProducts?.fetchProductById?.(id); } catch (e) { console.warn("Live product unavailable", e); }
    let p = online ? { ...(fromList || {}), ...online } : fromList;
    if (online && fromList) ["description", "gallery", "systemRequirements", "delivery", "warranty"].forEach((k) => {
      const v = online[k];
      if (v == null || v === "" || (Array.isArray(v) && !v.length)) p[k] = fromList[k];
    });
    if (!p && window.OlafExtraProducts?.getProductById) p = window.OlafExtraProducts.getProductById(id);
    if (p && !p.supplierProduct && window.OlafProducts?.fetchActiveProductPackages) {
      try { packages = listy(await window.OlafProducts.fetchActiveProductPackages(id)); } catch { packages = []; }
    }
    return { p, catalog };
  }

  const option = () => {
    const pkg = packages.find((x) => String(x.id) === String(pkgId)) || null;
    const src = pkg || product || {};
    return { pkg, price: Number(src.price || 0), compareAt: src.compareAt == null ? null : Number(src.compareAt), stock: Number(src.stock || 0) };
  };

  function render(catalog) {
    const p = product;
    document.title = `${clean(p.name)} | OLAF SHOP`;
    $("[data-crumb]").textContent = clean(p.name);
    const gallery = [...new Set([V.heroOf(p), ...listy(p.gallery)].filter(Boolean))].slice(0, 10);
    const req = p.systemRequirements || {};
    const reqMin = listy(req.minimum), reqRec = listy(req.recommended);
    const tags = listy(p.tags).slice(0, 12);

    $(".pd-crumb").insertAdjacentHTML("afterend", `<h1 class="pd-title">${esc(clean(p.name))}</h1>${p.publisher ? `<p class="pd-sub">${esc(clean(p.publisher))}</p>` : ""}`);
    $("[data-pd-body]").innerHTML = `
      <div class="pd-media">
        <div class="pd-hero"><img data-hero src="${esc(gallery[0] || V.imgOf(p))}" alt="ภาพจากเกม ${esc(clean(p.name))}" onerror="this.onerror=null;this.src='${esc(V.imgOf(p))}'"></div>
        ${gallery.length > 1 ? `<div class="pd-thumbs" role="list">${gallery.map((g, i) => `<button type="button" role="listitem" data-shot="${esc(g)}" aria-current="${i === 0}" aria-label="ภาพที่ ${i + 1}"><img src="${esc(g)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      </div>
      <div class="pd-info">
        ${p.description ? `<section class="pd-block"><h2>เกี่ยวกับสินค้า</h2><div class="prose">${esc(String(p.description).replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|li|h\d)>/gi, "\n").replace(/<[^>]*>/g, "").replace(/\n{3,}/g, "\n\n").trim())}</div></section>` : ""}
        ${tags.length ? `<section class="pd-block"><h2>แท็ก</h2><ul class="chips" style="margin:0">${tags.map((t) => `<li><a class="chip" href="/v2/products.html?tag=${encodeURIComponent(t)}">${esc(t)}</a></li>`).join("")}</ul></section>` : ""}
        ${reqMin.length || reqRec.length ? `<section class="pd-block"><h2>สเปกที่ต้องใช้</h2><div class="req">
          ${reqMin.length ? `<div><h3>ขั้นต่ำ</h3><ul>${reqMin.map((r) => `<li>${esc(clean(r))}</li>`).join("")}</ul></div>` : ""}
          ${reqRec.length ? `<div><h3>แนะนำ</h3><ul>${reqRec.map((r) => `<li>${esc(clean(r))}</li>`).join("")}</ul></div>` : ""}</div></section>` : ""}
        <section class="pd-block"><h2>ก่อนซื้อควรรู้</h2><ul class="facts">
          <li><span>หมวด</span><b>${esc(V.catLabel(p.category))}</b></li>
          <li><span>การจัดส่ง</span><b>${esc(clean(p.delivery) || (p.supplierProduct ? "รับไอดีอัตโนมัติหลังชำระ" : "รับข้อมูลหลังยืนยันสลิป"))}</b></li>
          <li><span>การรับประกัน</span><b>${esc(clean(p.warranty) || "แอดมินดูแล 12:00–23:00 น.")}</b></li>
          ${Number(p.sold) > 0 ? `<li><span>ขายแล้ว</span><b>${num(p.sold)} ชิ้น</b></li>` : ""}
        </ul><p class="note" style="margin-top:12px">ถ้านำไอดีไปขายต่อ การรับประกันจะสิ้นสุดทันที</p></section>
      </div>
      <aside class="buy" aria-label="สั่งซื้อ">
        <div class="buy-cover"><img src="${esc(V.imgOf(p))}" alt="" onerror="this.onerror=null;this.src='/assets/placeholder.svg'"></div>
        <span class="kind">${esc(V.catLabel(p.category))}</span>
        <div data-price></div>
        ${packages.length ? `<div class="pkgs" role="group" aria-label="เลือกแพ็กเกจ">${packages.map((k) => `<button class="pkg" type="button" data-pkg="${esc(k.id)}" aria-pressed="false" ${Number(k.stock) > 0 ? "" : "disabled"}><span>${esc(clean(k.title))}</span><small>${esc(clean(k.subtitle || (Number(k.stock) > 0 ? `เหลือ ${num(k.stock)}` : "หมด")))}</small><b>${baht(k.price)}</b></button>`).join("")}</div>` : ""}
        ${p.supplierProduct ? "" : `<div class="qty"><span>จำนวน</span><div class="qty-ctl"><button type="button" data-qty="-1" aria-label="ลดจำนวน">−</button><output data-qty-out aria-live="polite">1</output><button type="button" data-qty="1" aria-label="เพิ่มจำนวน">+</button></div></div>`}
        <button class="btn btn-primary btn-block" type="button" data-buy>${icon("bag")}ซื้อเลย</button>
        <p class="note" data-buy-note></p>
      </aside>`;

    const related = catalog.filter((x) => x.id !== p.id && x.category === p.category && Number(x.stock) > 0).slice(0, 12);
    if (related.length) {
      $("[data-pd]").insertAdjacentHTML("beforeend", `<section class="sec" aria-labelledby="rel-title"><div class="sec-head"><div><h2 id="rel-title">ในหมวดเดียวกัน</h2></div>
        <div class="sec-tools"><button class="icon-btn" type="button" data-prev="rel" aria-label="เลื่อนซ้าย">${icon("left")}</button><button class="icon-btn" type="button" data-next="rel" aria-label="เลื่อนขวา">${icon("right")}</button></div></div>
        <div class="rail" data-rail="rel">${related.map(V.cardHtml).join("")}</div></section>`);
      V.railControls($('[data-rail="rel"]'), $('[data-prev="rel"]'), $('[data-next="rel"]'));
    }

    $$("[data-shot]").forEach((b) => b.addEventListener("click", () => {
      $("[data-hero]").src = b.dataset.shot;
      $$("[data-shot]").forEach((x) => x.setAttribute("aria-current", String(x === b)));
    }));
    $$("[data-pkg]").forEach((b) => b.addEventListener("click", () => { pkgId = b.dataset.pkg; qty = 1; syncBuy(); }));
    $$("[data-qty]").forEach((b) => b.addEventListener("click", () => { qty += Number(b.dataset.qty); syncBuy(); }));
    $("[data-buy]").addEventListener("click", startCheckout);
    if (packages.length) pkgId = (packages.find((k) => Number(k.stock) > 0) || packages[0]).id;
    syncBuy();
  }

  function syncBuy() {
    const o = option();
    qty = product.supplierProduct ? 1 : Math.max(1, Math.min(qty, Math.max(o.stock, 1)));
    const st = V.stockState({ ...product, stock: o.stock });
    $("[data-price]").innerHTML = V.priceHtml({ price: o.price, compareAt: o.compareAt }) + `<span class="stock ${st.cls}" style="display:block;margin-top:6px">${st.label}</span>`;
    $$("[data-pkg]").forEach((b) => b.setAttribute("aria-pressed", String(String(b.dataset.pkg) === String(pkgId))));
    const out = $("[data-qty-out]"); if (out) out.textContent = qty;
    const canBuy = o.stock > 0;
    $("[data-buy]").disabled = !canBuy;
    $("[data-buy]").innerHTML = canBuy ? `${icon("bag")}ซื้อเลย · ${baht(o.price * qty)}` : "สินค้าหมด";
    $("[data-buy-note]").textContent = canBuy ? "จ่ายผ่านพร้อมเพย์ TrueMoney หรือใช้ Point ได้" : "สินค้าหมดชั่วคราว ลองดูเกมอื่นในหมวดเดียวกันด้านล่าง";
  }

  /* ---------- errors (same wording rules as the old product page) ---------- */
  function orderError(error) {
    if (product?.supplierProduct) {
      const c = error?.code;
      if (c === "UNPAID_POINT_EVIDENCE_REQUIRED") return "หลักฐาน Point ของออเดอร์ค้างไม่ครบ กรุณาติดต่อร้าน";
      if (c === "ORDER_REPLACED") return "ออเดอร์เดิมถูกยกเลิกแล้ว กดซื้อใหม่เพื่อตรวจราคาอีกครั้ง";
      if (c === "POINT_BALANCE_INSUFFICIENT") return "Point ไม่พอ ตรวจยอดแล้วลองใหม่";
      if (c === "SUPPLIER_OUT_OF_STOCK" || c === "OUT_OF_STOCK") return "สินค้าหมดชั่วคราว";
      if (["SUPPLIER_RATE_LIMITED", "RATE_LIMITED", "SUPPLIER_DATABASE_RATE_LIMITED"].includes(c)) return `คำขอถี่เกินไป รอ ${Math.max(1, Number(error.retryAfter) || 60)} วินาทีแล้วลองใหม่`;
      if (c === "SUPPLIER_PRICE_CHANGED") return "ราคาเปลี่ยนแล้ว ปิดหน้าต่างแล้วกดซื้อใหม่";
      if (c === "AUTH_REQUIRED") return "กรุณาเข้าสู่ระบบก่อนสั่งซื้อ";
      return `ยังสั่งซื้อไม่ได้ ตรวจออเดอร์ของฉันก่อนลองใหม่ [${c || "NETWORK"}]`;
    }
    const m = String(error?.message || "");
    const map = [
      ["UNPAID_POINT_EVIDENCE_REQUIRED", "หลักฐาน Point ของออเดอร์ค้างไม่ครบ กรุณาติดต่อร้าน"],
      ["INSUFFICIENT_STOCK", "สินค้ามีไม่พอ ลดจำนวนแล้วลองใหม่"],
      ["PACKAGE_NOT_FOUND", "ไม่พบแพ็กเกจที่เลือก รีเฟรชหน้าแล้วลองใหม่"],
      ["PACKAGE_NOT_ACTIVE", "แพ็กเกจนี้ปิดขายชั่วคราว เลือกแพ็กเกจอื่น"],
      ["AUTH_REQUIRED", "กรุณาเข้าสู่ระบบก่อนสั่งซื้อ"],
      ["PRODUCT_NOT_FOUND", "ไม่พบสินค้านี้ หรือสินค้าถูกปิดชั่วคราว"],
      ["INVALID_QUANTITY", "จำนวนสินค้าไม่ถูกต้อง"],
      ["POINT_BALANCE_INSUFFICIENT", "Point ไม่พอ รีเฟรชยอด Point แล้วลองใหม่"]
    ];
    return map.find(([k]) => m.includes(k))?.[1] || "สร้างคำสั่งซื้อไม่ได้ กรุณาลองใหม่";
  }
  function couponError(error) {
    const m = String(error?.message || "");
    const map = [["COUPON_NOT_FOUND", "ไม่พบโค้ดนี้"], ["COUPON_INACTIVE", "โค้ดนี้ถูกปิดใช้งาน"], ["COUPON_NOT_STARTED", "โค้ดนี้ยังไม่เริ่มใช้"], ["COUPON_EXPIRED", "โค้ดนี้หมดอายุแล้ว"], ["COUPON_USAGE_LIMIT", "โค้ดนี้ถูกใช้ครบแล้ว"], ["COUPON_POINTS_COMBINATION", "ใช้โค้ดพร้อม Point ไม่ได้"]];
    return map.find(([k]) => m.includes(k))?.[1] || "ตรวจโค้ดไม่สำเร็จ ลองใหม่";
  }

  /* ---------- checkout ---------- */
  async function startCheckout(e) {
    const user = await V.currentUser();
    if (!user) { toast("เข้าสู่ระบบก่อนสั่งซื้อ กำลังพาไปหน้าเข้าสู่ระบบ"); setTimeout(() => (location.href = V.loginUrl()), 1200); return; }
    const btn = e.currentTarget;
    if (product.supplierProduct) {
      btn.disabled = true; btn.textContent = "กำลังตรวจราคาล่าสุด…";
      try {
        if (!window.OlafSupplierUI?.quote) throw Object.assign(new Error(), { code: "SUPPLIER_SERVICE_UNAVAILABLE" });
        const q = await window.OlafSupplierUI.quote(product.rawPublic.id);
        if (!q.available) throw Object.assign(new Error("SUPPLIER_OUT_OF_STOCK"), { code: "SUPPLIER_OUT_OF_STOCK" });
        product.price = q.price; product.rawPublic.price = q.price; qty = 1;
      } catch (error) { toast(orderError(error), "bad", 6000); syncBuy(); return; }
      syncBuy();
    }
    openReview(user);
  }

  function openReview(user) {
    const o = option();
    const subtotal = o.price * qty;
    const supplier = Boolean(product.supplierProduct);
    const st = { balance: 0, usePoints: false, coupon: null, subtotal, base: subtotal };
    const d = P.setSheet({
      title: "ยืนยันคำสั่งซื้อ",
      step: 1,
      body: `<div class="line-item"><img src="${esc(V.imgOf(product))}" alt=""><div><b>${esc(clean(product.name))}</b><small>${esc(o.pkg ? `แพ็กเกจ ${clean(o.pkg.title)}` : V.catLabel(product.category))} · จำนวน ${qty}</small></div></div>
        <div class="box"><h3>จ่ายด้วย</h3><div class="methods" role="radiogroup" aria-label="ช่องทางชำระเงิน">
          <label class="method"><input type="radio" name="pm" value="promptpay" checked>${icon("qr")}<b>พร้อมเพย์ QR</b><small>แอปธนาคารไหนก็ได้</small></label>
          <label class="method"><input type="radio" name="pm" value="wallet">${icon("wallet")}<b>TrueMoney Wallet</b><small>สแกนด้วยแอป TrueMoney</small></label></div></div>
        <div class="box" data-points-box><label class="check"><input type="checkbox" data-use-points disabled><span>ใช้ Point ลดราคา <small class="note" data-points-bal>(กำลังโหลดยอด…)</small></span></label><p class="note" data-points-note style="margin-top:6px">1 Point = 1 บาท</p></div>
        ${supplier ? "" : `<div class="box"><h3>โค้ดส่วนลด</h3><div class="inline"><label class="sr-only" for="v2-coupon">โค้ดส่วนลด</label><input class="field" id="v2-coupon" placeholder="ใส่โค้ดถ้ามี" autocomplete="off"><button class="btn btn-ghost" type="button" data-coupon>ใช้โค้ด</button></div><p class="note" data-coupon-note style="margin-top:6px"></p></div>`}
        <div class="box"><div class="row"><span>ราคาสินค้า</span><b>${baht(subtotal)}</b></div>
          <div class="row" data-row-coupon hidden><span>ส่วนลดโค้ด</span><b data-coupon-amt></b></div>
          <div class="row" data-row-points hidden><span>ใช้ Point</span><b data-points-amt></b></div>
          <div class="row total" style="margin-top:10px"><span>ยอดที่ต้องจ่าย</span><b data-total>${baht(subtotal)}</b></div></div>
        <div class="box"><h3>เงื่อนไขการสั่งซื้อ</h3><ul style="margin:0;padding-left:18px;color:#d1d1d6;font-size:14px;display:grid;gap:4px">
          <li>แอดมินช่วยแก้ปัญหาเวลา 12:00–23:00 น.</li><li>นำไอดีไปขายต่อ การรับประกันสิ้นสุดทันที</li><li>หลังชำระแล้ว ถ้าไม่ทำตามคู่มือจนเกิดปัญหา ร้านจะช่วยเท่าที่ทำได้</li></ul>
          <label class="check" style="margin-top:12px"><input type="checkbox" data-terms><span>ฉันอ่านและยอมรับเงื่อนไขการสั่งซื้อแล้ว</span></label></div>`,
      foot: `<button class="btn btn-primary btn-block" type="button" data-submit disabled>ดำเนินการชำระเงิน</button><p class="note" style="text-align:center">กดแล้วระบบจะจองสินค้าและแสดง QR ให้สแกน</p>`
    });

    const discountPoints = () => (st.usePoints && !st.coupon ? Math.min(st.balance, Math.max(st.base - (st.coupon?.amount || 0), 0)) : 0);
    const totalNow = () => Math.max(st.base - (st.coupon?.amount || 0) - discountPoints(), 0);
    const sync = () => {
      const pts = discountPoints(), total = totalNow();
      const hasPts = !st.coupon && st.balance > 0 && st.base > 0;
      const cb = $("[data-use-points]", d);
      cb.disabled = !hasPts; if (!hasPts) { cb.checked = false; st.usePoints = false; }
      $("[data-points-box]", d).hidden = Boolean(st.coupon);
      $("[data-points-bal]", d).textContent = `(มี ${num(st.balance)} Point)`;
      $("[data-points-note]", d).textContent = !hasPts ? "ยังไม่มี Point ให้ใช้" : total <= 0 && pts > 0 ? "Point จ่ายครบทั้งหมด ไม่ต้องแนบสลิป" : pts > 0 ? `ใช้ ${num(pts)} Point เหลือจ่าย ${baht(total)}` : "1 Point = 1 บาท ใช้ได้สูงสุดเท่ายอดสั่งซื้อ";
      $("[data-row-points]", d).hidden = pts <= 0; $("[data-points-amt]", d).textContent = `-${baht(pts)}`;
      $("[data-row-coupon]", d).hidden = !st.coupon; if (st.coupon) $("[data-coupon-amt]", d).textContent = `-${baht(st.coupon.amount)}`;
      $("[data-total]", d).textContent = baht(total);
      $(".methods", d).closest(".box").hidden = total <= 0 && pts > 0;
      const sub = $("[data-submit]", d);
      sub.textContent = total <= 0 && pts > 0 ? "ใช้ Point สั่งซื้อทันที" : `ดำเนินการชำระเงิน · ${baht(total)}`;
      sub.disabled = !$("[data-terms]", d).checked;
    };
    $("[data-terms]", d).addEventListener("change", sync);
    $("[data-use-points]", d).addEventListener("change", (ev) => { st.usePoints = ev.target.checked; sync(); });
    window.OlafOrders?.fetchPointBalance?.().then((w) => { st.balance = Number(w?.balance || 0); sync(); }).catch(() => { st.balance = 0; sync(); });
    sync();

    $("[data-coupon]", d)?.addEventListener("click", async (ev) => {
      const code = $("#v2-coupon", d).value.trim();
      const note = $("[data-coupon-note]", d);
      if (!code) { note.textContent = "ใส่โค้ดก่อนกดใช้"; return; }
      if (!window.OlafCoupons?.preview) { note.textContent = "ระบบโค้ดส่วนลดยังไม่พร้อม"; return; }
      ev.currentTarget.disabled = true;
      try {
        const pv = await window.OlafCoupons.preview({ code, subtotal: st.subtotal });
        st.coupon = { code: String(pv.code || code).toUpperCase(), amount: Math.max(Number(pv.discountAmount || 0), 0) };
        st.usePoints = false;
        note.className = "note is-ok"; note.textContent = `ใช้โค้ด ${st.coupon.code} แล้ว (ใช้ Point พร้อมกันไม่ได้)`;
      } catch (error) {
        st.coupon = null; note.className = "note is-bad"; note.textContent = couponError(error);
      } finally { ev.currentTarget.disabled = false; sync(); }
    });

    $("[data-submit]", d).addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      const method = P.normMethod($('input[name="pm"]:checked', d)?.value);
      const pointsToUse = discountPoints();
      btn.disabled = true; btn.textContent = "กำลังสร้างออเดอร์…";
      try {
        if (!window.OlafOrders?.createOrder) throw new Error("Supabase order client is not ready");
        const order = supplier
          ? await window.OlafSupplierUI.createCheckout(product.rawPublic, method, pointsToUse || 0)
          : await window.OlafOrders.createOrder({
              productId: product.id,
              quantity: qty,
              paymentMethod: method,
              customerName: user.displayName || user.username || "",
              packageId: o.pkg?.id || null,
              pointsToUse: pointsToUse || 0,
              couponCode: st.coupon ? st.coupon.code : "",
              couponSubtotal: st.subtotal || 0
            });
        refreshStock();
        if (Number(order?.total || 0) <= 0 || order?.paymentStatus === "verified") {
          P.setSheet({ title: "เสร็จแล้ว", step: 3, body: `<div class="done">${icon("check")}<h3>${pointsToUse > 0 ? "สั่งซื้อสำเร็จด้วย Point" : "สั่งซื้อสำเร็จ"}</h3><p class="note">${order?.status === "delivered" ? "ส่งข้อมูลสินค้าให้แล้ว" : "กำลังจัดส่ง ตรวจสถานะได้ในคลังสินค้า"}</p><p class="note">รายการ ${esc(P.ref(order))}</p></div>`, foot: `<a class="btn btn-primary btn-block" href="/profile.html?order=${encodeURIComponent(order.id)}#inventory">เปิดคลังสินค้า</a>` });
          return;
        }
        P.showPayment(order, { store, kind: "order", onCancelled: refreshStock });
        toast("สร้างออเดอร์แล้ว สแกนจ่ายแล้วแนบสลิปได้เลย", "ok");
      } catch (error) {
        console.error("Create order failed", error);
        toast(orderError(error), "bad", 6000);
        btn.disabled = false; sync();
      }
    });
    return d;
  }

  async function refreshStock() {
    try {
      const fresh = await window.OlafProducts?.fetchProductById?.(id);
      if (fresh) { product = { ...product, price: fresh.price, compareAt: fresh.compareAt, stock: fresh.stock }; }
      if (!product.supplierProduct && window.OlafProducts?.fetchActiveProductPackages) packages = listy(await window.OlafProducts.fetchActiveProductPackages(id));
      syncBuy();
    } catch {}
  }

  loadProduct().then(({ p, catalog }) => {
    if (!p) {
      $("[data-crumb]").textContent = "ไม่พบสินค้า";
      $("[data-pd-body]").outerHTML = `<div class="empty" style="padding:80px 20px"><h1 style="font-size:28px">ไม่พบสินค้านี้</h1><p style="margin:10px 0 20px">สินค้าอาจถูกปิดขายหรือลิงก์ไม่ถูกต้อง</p><a class="btn btn-primary" href="/v2/products.html">ดูเกมทั้งหมด</a></div>`;
      return;
    }
    product = p;
    render(catalog);
  });
})();
