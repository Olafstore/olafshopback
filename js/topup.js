/* OLAF v2 top-up. Same backend call as point-topup.js:
   OlafOrders.createPointTopupOrder({amount, paymentMethod, customerName}), amount clamped to 1..50,000. */
(() => {
  "use strict";
  const V = window.V2, P = window.V2Pay;
  const { $, $$, baht, num, icon, toast } = V;
  V.renderHeader("topup");
  V.renderFooter();
  $$("[data-ic]").forEach((el) => (el.outerHTML = icon(el.dataset.ic)));
  $("[data-wallet-icon]").outerHTML = icon("coins");

  const PACKS = [50, 100, 200, 500, 1000];
  const amountEl = $("[data-amount]");
  let user = null, store = {};

  $("[data-packs]").innerHTML = PACKS.map((n) => `<button class="pack" type="button" data-pack="${n}" aria-pressed="${n === 100}"><div><small>เติมเข้า Wallet</small><br><b>${num(n)} Point</b></div><span>จ่าย ${baht(n)}</span></button>`).join("");

  const amount = () => Math.max(1, Math.min(Math.round(Number(amountEl.value || 0)), 50000));
  function sync() {
    const a = amount();
    $("[data-get]").textContent = `${num(a)} Point`;
    $("[data-pay]").textContent = baht(a);
    $$("[data-pack]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.pack) === Number(amountEl.value))));
  }
  $("[data-packs]").addEventListener("click", (e) => { const b = e.target.closest("[data-pack]"); if (!b) return; amountEl.value = b.dataset.pack; sync(); });
  amountEl.addEventListener("input", sync);
  amountEl.addEventListener("blur", () => { amountEl.value = amount(); sync(); });
  sync();

  async function loadBalance() {
    if (!user || !window.OlafOrders?.fetchPointBalance) return;
    try { const w = await window.OlafOrders.fetchPointBalance(); $("[data-balance]").textContent = num(w.balance); $("[data-wallet]").hidden = false; } catch {}
  }
  document.addEventListener("v2:topup-done", loadBalance);

  function topupError(error) {
    const m = String(error?.code || error?.message || error || "");
    if (m.includes("AUTH_REQUIRED")) return "กรุณาเข้าสู่ระบบก่อนเติม Point";
    if (m.includes("INVALID_POINT_TOPUP_AMOUNT")) return "จำนวน Point ไม่ถูกต้อง กรอก 1 – 50,000";
    return "สร้างรายการเติม Point ไม่ได้ กรุณาลองใหม่";
  }

  $("[data-topup]").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!user) { toast("เข้าสู่ระบบก่อนเติม Point", "bad"); return; }
    if (!window.OlafOrders?.createPointTopupOrder) { toast("ระบบเติม Point ยังไม่พร้อม", "bad"); return; }
    const btn = $("[data-submit]");
    const a = amount();
    amountEl.value = a; sync();
    btn.disabled = true; btn.textContent = "กำลังสร้างรายการ…";
    try {
      const order = await window.OlafOrders.createPointTopupOrder({
        amount: a,
        paymentMethod: P.normMethod($('input[name="pm"]:checked').value),
        customerName: user.displayName || user.username || ""
      });
      P.showPayment(order, { store, kind: "topup" });
    } catch (error) {
      console.error("Create top-up failed", error);
      toast(topupError(error), "bad", 6000);
    } finally {
      btn.disabled = false; btn.textContent = "สร้างรายการเติม Point";
    }
  });

  (async () => {
    [user, store] = await Promise.all([V.currentUser(), V.loadStore()]);
    if (!user) {
      $("[data-login]").hidden = false;
      $("[data-login-link]").href = V.loginUrl();
      $("[data-submit]").disabled = true;
    } else loadBalance();
  })();
})();
