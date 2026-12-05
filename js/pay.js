/* OLAF v2 payment sheet: QR, slip upload and result.
   Same calls as the old product.js / point-topup.js:
   OlafOrders.uploadPaymentSlip (scans the slip QR via OlafSlipQr, then /api/verify-slip)
   and OlafOrders.cancelMyOrder. */
(() => {
  "use strict";
  const { $, esc, baht, num, icon, toast } = window.V2;

  const normMethod = (m) => (["wallet", "wallet-api", "truemoney", "true_money"].includes(String(m || "").trim().toLowerCase()) ? "wallet" : "promptpay");
  const uniq = (a) => [...new Set(a.map((v) => String(v || "").trim()).filter(Boolean))];
  const urlFields = (s) => (s && typeof s === "object" ? [s.qrUrl, s.qr_url, s.qrCodeUrl, s.qr_code_url, s.paymentQrUrl, s.payment_qr_url, s.imageUrl, s.image_url, s.publicUrl, s.public_url, s.signedUrl, s.signed_url, s.dataUrl, s.data_url] : []);

  function channelFor(store, method) {
    const list = Array.isArray(store?.paymentChannels) ? store.paymentChannels : [];
    return list.find((c) => c?.isActive !== false && normMethod(c.method || c.id) === normMethod(method)) || null;
  }

  function promptPayUrl(store, amount) {
    const info = store?.payment ?? {};
    const ch = channelFor(store, "promptpay");
    const id = String(ch?.promptPayId || ch?.promptpayId || info.promptPayId || info.promptpayId || store?.promptPayId || window.OLAF_CONFIG?.promptPayId || "").trim().replace(/[^\d]/g, "");
    const n = Number(amount);
    if (!id || !Number.isFinite(n) || n <= 0) return "";
    return `https://promptpay.io/${encodeURIComponent(id)}/${n.toFixed(2)}.png`;
  }

  function qrCandidates(order, store) {
    const method = normMethod(order.paymentMethod);
    const ch = channelFor(store, method);
    const info = store?.payment ?? {};
    const orderQrMethod = order?.paymentQrMethod || order?.payment_qr_method;
    const orderUrls = orderQrMethod && normMethod(orderQrMethod) === method ? urlFields(order) : [];
    if (method === "wallet") return uniq([...orderUrls, ...urlFields(ch), info.trueMoneyQrUrl, info.true_money_qr_url, info.walletQrUrl, info.wallet_qr_url]);
    return uniq([...orderUrls, ...urlFields(ch), info.manualQrUrl, info.manual_qr_url, info.qrUrl, info.qr_url, promptPayUrl(store, order.total)]);
  }

  const ref = (o) => { const r = String(o?.orderNumber || o?.id || "").trim(); return r ? (r.startsWith("#") ? r : `#${r}`) : "-"; };

  function slipError(error) {
    const code = String(error?.code || error?.message || "");
    if (code === "PAYMENT_AMOUNT_INSUFFICIENT") {
      const credited = Number(error?.pointCreditAmount || 0);
      const suffix = credited > 0 ? ` ยอดที่ชำระ ${baht(credited)} ถูกแปลงเป็น Point แล้ว` : " ยอดที่ชำระจะถูกแปลงเป็น Point";
      return error?.orderCancelled ? `ออเดอร์ถูกยกเลิกและคืนสต็อกแล้ว เพราะยอดเงินไม่พอ${suffix}` : `ยอดเงินไม่พอ${suffix}`;
    }
    const map = {
      SLIP_FILE_MUST_BE_IMAGE: "กรุณาเลือกไฟล์รูปภาพสลิป",
      SLIP_FILE_TOO_LARGE: "ไฟล์สลิปใหญ่เกินไป กรุณาใช้รูปที่เล็กลง",
      SLIP_QR_SCANNER_NOT_READY: "ระบบอ่าน QR ยังโหลดไม่เสร็จ รอสักครู่แล้วลองใหม่",
      SLIP_QR_NOT_FOUND: "ไม่พบ QR ในรูป ใช้ภาพสลิปต้นฉบับที่เห็น QR ชัด ๆ",
      INVALID_SLIP_QR: "QR ในรูปไม่ใช่ QR ตรวจสอบสลิป",
      PAYMENT_METHOD_MISMATCH: "สลิปไม่ตรงกับช่องทางชำระเงินที่เลือก",
      PAYMENT_AMOUNT_MISMATCH: "ยอดเงินในสลิปไม่ตรงกับยอดที่ต้องชำระ",
      PAYMENT_TIME_MISMATCH: "เวลาในสลิปไม่ตรงกับช่วงเวลาของรายการนี้",
      RECEIVER_MISMATCH: "ชื่อผู้รับเงินในสลิปไม่ตรงกับบัญชีร้าน",
      DUPLICATE_SLIP: "สลิปนี้ถูกใช้ไปแล้ว",
      RDCW_QUOTA_EXCEEDED: "ระบบตรวจสลิปใช้ไม่ได้ชั่วคราว กรุณาติดต่อแอดมิน",
      RDCW_IP_NOT_ALLOWED: "ระบบตรวจสลิปยังไม่พร้อม กรุณาติดต่อแอดมิน",
      RDCW_TEMPORARY_ERROR: "ระบบตรวจสลิปขัดข้องชั่วคราว ร้านเก็บสลิปไว้ตรวจให้แล้ว",
      PAYMENT_VERIFY_API_UNREACHABLE: "เชื่อมต่อระบบตรวจสลิปไม่ได้ ร้านเก็บสลิปไว้ตรวจให้แล้ว"
    };
    return map[code] || error?.message || "ตรวจสลิปไม่สำเร็จ กรุณาลองใหม่";
  }

  /* ---------- sheet shell ---------- */
  function sheet() {
    let d = $("#v2-sheet");
    if (d) return d;
    d = document.createElement("dialog");
    d.id = "v2-sheet";
    d.className = "sheet";
    d.setAttribute("aria-labelledby", "v2-sheet-title");
    d.innerHTML = `<div class="sheet-in"><div class="sheet-head"><h2 id="v2-sheet-title"></h2><button class="icon-btn" type="button" data-sheet-close aria-label="ปิด">${icon("close")}</button></div>
      <ol class="steps" aria-hidden="true"><li></li><li></li><li></li></ol><div class="sheet-body"></div><div class="sheet-foot"></div></div>`;
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-sheet-close]")) d.close(); });
    document.body.append(d);
    return d;
  }

  function setSheet({ title, step = 1, body = "", foot = "" }) {
    const d = sheet();
    $("#v2-sheet-title", d).textContent = title;
    d.querySelectorAll(".steps li").forEach((li, i) => li.classList.toggle("is-done", i < step));
    $(".sheet-body", d).innerHTML = body;
    $(".sheet-foot", d).innerHTML = foot;
    $(".sheet-foot", d).hidden = !foot;
    if (!d.open) d.showModal();
    return d;
  }

  /* ---------- payment step ---------- */
  function showPayment(order, { store, kind = "order", onCancelled } = {}) {
    const method = normMethod(order.paymentMethod);
    const urls = qrCandidates(order, store);
    const isTopup = kind === "topup";
    const d = setSheet({
      title: "สแกนจ่าย",
      step: 2,
      body: `<div class="big-amount"><span>ยอดที่ต้องชำระ</span><b>${baht(order.total)}</b><span>รายการ ${esc(ref(order))}</span></div>
        ${urls.length ? `<div class="qr"><img alt="QR สำหรับชำระเงิน ${esc(baht(order.total))}" data-qr><small>${method === "wallet" ? "สแกนด้วยแอป TrueMoney Wallet" : "สแกนด้วยแอปธนาคาร (พร้อมเพย์)"}</small></div>`
          : `<div class="qr-missing">ร้านยังไม่ได้ตั้งค่า QR สำหรับช่องทางนี้ กรุณาติดต่อแอดมินพร้อมเลขรายการ ${esc(ref(order))}</div>`}
        <div class="box"><h3>ขั้นตอน</h3><ol style="margin:0;padding-left:20px;color:#d1d1d6;font-size:14px;display:grid;gap:4px">
          <li>โอนยอด ${baht(order.total)} พอดี ไม่ปัดเศษ</li><li>เก็บภาพสลิปต้นฉบับที่เห็น QR ชัด</li><li>กด "แนบสลิป" ระบบจะตรวจและ${isTopup ? "เติม Point ให้ทันที" : "ยืนยันออเดอร์ให้ทันที"}</li></ol></div>
        <p class="note" data-pay-note role="status"></p>`,
      foot: `<button class="btn btn-primary btn-block" type="button" data-slip>${icon("upload")}แนบสลิป</button>
        <button class="btn btn-ghost btn-block" type="button" data-cancel>ยกเลิกรายการนี้</button>`
    });

    const img = $("[data-qr]", d);
    if (img) {
      let i = 0;
      img.onerror = () => { i += 1; if (i < urls.length) img.src = urls[i]; else img.replaceWith(Object.assign(document.createElement("p"), { textContent: "โหลด QR ไม่ได้ กรุณาติดต่อแอดมิน" })); };
      img.src = urls[0];
    }

    const note = $("[data-pay-note]", d);
    const slipBtn = $("[data-slip]", d);
    const input = Object.assign(document.createElement("input"), { type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true });
    d.append(input);
    slipBtn.addEventListener("click", () => input.click());
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      slipBtn.disabled = true;
      slipBtn.textContent = "กำลังตรวจสลิป…";
      note.className = "note";
      note.textContent = "กำลังอ่าน QR บนสลิปและตรวจกับธนาคาร อาจใช้เวลาสักครู่";
      try {
        if (!window.OlafOrders?.uploadPaymentSlip) throw new Error("SLIP_UPLOAD_CLIENT_NOT_READY");
        const verified = await window.OlafOrders.uploadPaymentSlip({ orderId: order.id, file });
        showResult(verified, { kind, order });
      } catch (error) {
        console.error("Slip upload failed", error);
        note.className = "note is-bad";
        note.textContent = slipError(error);
        toast(slipError(error), "bad", 7000);
        if (error?.orderCancelled) { onCancelled?.(); }
      } finally {
        slipBtn.disabled = false;
        slipBtn.innerHTML = `${icon("upload")}แนบสลิป`;
      }
    });

    $("[data-cancel]", d).addEventListener("click", async (e) => {
      if (!confirm("ยกเลิกรายการนี้ใช่ไหม? ถ้าโอนเงินไปแล้วอย่ายกเลิก ให้แนบสลิปแทน")) return;
      const b = e.currentTarget;
      b.disabled = true;
      try {
        await window.OlafOrders.cancelMyOrder(order.id);
        toast("ยกเลิกรายการแล้ว", "ok");
        d.close();
        onCancelled?.();
      } catch (error) {
        toast("ยกเลิกไม่สำเร็จ กรุณาลองใหม่", "bad");
        b.disabled = false;
      }
    });
  }

  function showResult(verified, { kind, order }) {
    const pending = Boolean(verified?.verificationPending);
    const isTopup = kind === "topup";
    let title, text, href, cta;
    if (isTopup) {
      const credited = Number(verified?.pointCreditAmount || verified?.verification?.pointCreditAmount || order?.total || 0);
      title = pending ? "แนบสลิปแล้ว รอตรวจ" : "เติม Point สำเร็จ";
      text = pending ? "ระบบตรวจสลิปขัดข้องชั่วคราว ร้านจะตรวจและเติม Point ให้" : `ได้รับ ${num(credited)} Point เข้าบัญชีแล้ว`;
      href = "/v2/topup.html"; cta = "เติมเพิ่ม";
      document.dispatchEvent(new CustomEvent("v2:topup-done"));
    } else {
      title = pending ? "แนบสลิปแล้ว รอตรวจ" : "ชำระเงินสำเร็จ";
      text = pending ? "ระบบตรวจสลิปขัดข้องชั่วคราว ร้านเก็บสลิปไว้ตรวจให้แล้ว"
        : Number(verified?.pointCreditAmount || 0) > 0 ? `ส่วนที่จ่ายเกิน ${baht(verified.pointCreditAmount)} ถูกแปลงเป็น Point แล้ว`
        : verified?.status === "delivered" ? "ส่งข้อมูลสินค้าให้แล้ว เปิดดูได้ในคลังสินค้า"
        : "ยืนยันการชำระแล้ว ร้านกำลังจัดส่ง";
      href = `/profile.html?order=${encodeURIComponent(order.id)}#inventory`; cta = "เปิดคลังสินค้า";
    }
    setSheet({
      title: "เสร็จแล้ว",
      step: 3,
      body: `<div class="done${pending ? "" : ""}">${icon(pending ? "alert" : "check")}<h3>${esc(title)}</h3><p class="note">${esc(text)}</p><p class="note">รายการ ${esc(ref(verified?.orderNumber ? verified : order))}</p></div>`,
      foot: `<a class="btn btn-primary btn-block" href="${href}">${cta}</a>`
    });
  }

  window.V2Pay = { normMethod, qrCandidates, sheet, setSheet, showPayment, showResult, slipError, ref };
})();
