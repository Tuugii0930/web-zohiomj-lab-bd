// ===== Нэвтрэх үеийн хамгаалалтын код (Sent.dm, Cloudflare Worker-оор) =====
// Worker-ийн хаягаа энд тавина. Хоосон бол кодгүйгээр нэвтэрнэ.
// АНХААР: Sent.dm API key-г энэ файлд ХЭЗЭЭ Ч бүү бич.
const OTP_URL = "https://hospital-otp.baatarsuhtuguldur5.workers.dev";

document.body.insertAdjacentHTML("beforeend", `
<div class="overlay" id="otpBox" hidden>
  <div class="modal">
    <div class="modal-head"><h2>Баталгаажуулах код</h2><button class="x" id="otpClose" aria-label="Хаах">✕</button></div>
    <p id="otpInfo"></p>
    <form id="otpForm">
      <input id="otpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 оронтой код">
      <div class="err" id="otpErr"></div>
      <button class="btn">Баталгаажуулах</button>
    </form>
    <button type="button" class="link" id="otpResend">Код дахин авах</button>
  </div>
</div>`);

let pending = null;   // код хүлээж буй хэрэглэгч
async function otpCall(body) {
  const r = await fetch(OTP_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "Алдаа гарлаа. Дахин оролдоно уу.");
}
async function sendCode() {
  const p = pending;
  $("otpErr").textContent = "";
  $("otpInfo").textContent = "Код илгээж байна...";
  try {
    await otpCall({ action: "send", phone: p.phone });
    if (pending === p) $("otpInfo").textContent = p.phone + " дугаарт код илгээх хүсэлт хүлээн авлаа.";
  } catch (e) {
    if (pending === p) { $("otpInfo").textContent = ""; $("otpErr").textContent = e.message; }
  }
}
const loginDirect = login;
login = function (user) {
  if (!OTP_URL || user.role !== "patient") return loginDirect(user);
  pending = { user, phone: load().users.find(u => u.id === user.id).phone };
  $("otpForm").reset();
  $("authForm").reset();
  $("otpBox").hidden = false;
  $("otpCode").focus();
  sendCode();
};
$("otpResend").onclick = sendCode;
$("otpClose").onclick = () => { pending = null; $("otpBox").hidden = true; };
$("otpForm").onsubmit = async e => {
  e.preventDefault();
  const p = pending, code = $("otpCode").value.trim();
  if (!/^\d{6}$/.test(code)) return $("otpErr").textContent = "6 оронтой код оруулна уу.";
  try {
    await otpCall({ action: "verify", phone: p.phone, code });
    if (pending !== p) return;   // хэрэглэгч цонхыг хаасан
    pending = null; $("otpBox").hidden = true;
    loginDirect(p.user);
  } catch (err) { $("otpErr").textContent = err.message; }
};
