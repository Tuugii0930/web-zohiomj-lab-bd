// ===== Цаг захиалгын хураамж: QR / банкны апп (ТУРШИЛТ, бодит мөнгө авахгүй) =====
const FEE = 20000;
const money = FEE.toLocaleString("en-US") + "₮";
const BANKS = ["Туршилт Банк А", "Туршилт Банк Б", "Туршилт Банк В", "Туршилт Хэтэвч"];   // зохиомол нэрс

// --- QR код (3-р хувилбар, L түвшин, 53 байт хүртэл) ---
function qrDraw(canvas, text) {
  const data = [...new TextEncoder().encode(text)].slice(0, 53);
  const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
  put(4, 4); put(data.length, 8); data.forEach(b => put(b, 8)); put(0, 4);
  const words = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join("").padEnd(8, "0"), 2));
  for (let p = 0; words.length < 55; p ^= 1) words.push(p ? 17 : 236);
  // Reed-Solomon
  const mul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >> 7) * 285); r ^= ((b >> i) & 1) * a; } return r; };
  let gen = [1], root = 1;
  for (let i = 0; i < 15; i++) {
    const next = [...gen, 0];
    gen.forEach((c, j) => next[j + 1] ^= mul(c, root));
    gen = next; root = mul(root, 2);
  }
  const ec = Array(15).fill(0);
  words.forEach(w => { const f = w ^ ec.shift(); ec.push(0); for (let i = 0; i < 15; i++) ec[i] ^= mul(gen[i + 1], f); });
  const stream = [];
  [...words, ...ec].forEach(w => { for (let i = 7; i >= 0; i--) stream.push(w >> i & 1); });
  // Хүснэгт
  const N = 29, m = Array.from({ length: N }, () => Array(N).fill(null));
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) m[y][x] = v ? 1 : 0; };
  [[3, 3], [N - 4, 3], [3, N - 4]].forEach(([cx, cy]) => {
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  });
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(22 + x, 22 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  for (let i = 8; i < N - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  const fmt = 0x77C4, f = i => fmt >> i & 1;
  for (let i = 0; i <= 5; i++) set(8, i, f(i));
  set(8, 7, f(6)); set(8, 8, f(7)); set(7, 8, f(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, f(i));
  for (let i = 0; i < 8; i++) set(N - 1 - i, 8, f(i));
  for (let i = 8; i < 15; i++) set(8, N - 15 + i, f(i));
  set(8, N - 8, 1);
  let k = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < N; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? N - 1 - v : v;
      if (m[y][x] === null) m[y][x] = (stream[k++] || 0) ^ ((x + y) % 2 === 0 ? 1 : 0);
    }
  }
  const s = 6, c = canvas.getContext("2d");
  canvas.width = canvas.height = (N + 8) * s;
  c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height); c.fillStyle = "#000";
  m.forEach((row, y) => row.forEach((v, x) => { if (v) c.fillRect((x + 4) * s, (y + 4) * s, s, s); }));
}

$("confirm").insertAdjacentHTML("beforebegin", `<p style="margin-top:14px">Цаг авах хураамж: <b>${money}</b></p>`);
document.body.insertAdjacentHTML("beforeend", `
<div class="overlay" id="payBox" hidden>
  <div class="modal">
    <div class="modal-head"><h2>Хураамж төлөх</h2><button class="x" id="payClose" aria-label="Хаах">✕</button></div>
    <p class="pill" style="margin:10px 0">ТУРШИЛТЫН ТӨЛБӨР · мөнгө авахгүй</p>
    <div id="payStep">
      <p id="payInfo"></p>
      <h2 style="margin:10px 0">${money}</h2>
      <div class="tabs"><button type="button" id="tabQr" class="on">QR код</button><button type="button" id="tabBank">Банкны апп</button></div>
      <div id="qrPane" style="text-align:center"><canvas id="qr" style="width:210px;max-width:100%;border-radius:10px"></canvas><p class="hint">Туршилтын QR. Банкны апп-аар төлбөр хийгдэхгүй.</p></div>
      <div id="bankPane" class="banks" hidden>${BANKS.map(b => `<button type="button" class="btn light" data-bank="${b}">🏦 ${b}</button>`).join("")}</div>
      <form id="payForm" style="margin-top:12px">
        <input id="payEmail" type="email" placeholder="Баримт хүлээн авах имэйл" autocomplete="email">
        <input id="payPass" type="password" placeholder="Энэ сайтын бүртгэлийн нууц үг" autocomplete="current-password">
        <p class="hint">Банкны болон имэйлийн нууц үгээ хэзээ ч бүү оруул.</p>
        <label style="display:flex;gap:10px;align-items:center;cursor:pointer"><input type="checkbox" id="payCheck" style="width:20px;height:20px;flex:none"> Төлбөрөө төлсөн (туршилт)</label>
        <div class="err" id="payErr"></div>
        <button class="btn" id="payNow" disabled>Баримт имэйлээр авах</button>
      </form>
    </div>
    <div id="payDone" hidden>
      <h3>Туршилтын баримт</h3>
      <p id="receipt" style="white-space:pre-line;line-height:1.7"></p>
      <p id="mailState" class="hint"></p>
      <button class="btn" id="payOk" style="width:100%;margin-top:12px">Хаах</button>
    </div>
  </div>
</div>`);

let order = null, bank = null;   // төлбөр хүлээж буй цаг, сонгосон банк
function payTab(qr) {
  $("tabQr").classList.toggle("on", qr); $("tabBank").classList.toggle("on", !qr);
  $("qrPane").hidden = !qr; $("bankPane").hidden = qr; $("payErr").textContent = "";
}
$("payCheck").onchange = () => $("payNow").disabled = !$("payCheck").checked;
$("tabQr").onclick = () => payTab(true);
$("tabBank").onclick = () => payTab(false);
$("bankPane").onclick = e => {
  const b = e.target.closest("[data-bank]"); if (!b) return;
  bank = b.dataset.bank;
  $("bankPane").querySelectorAll("button").forEach(x => x.classList.toggle("light", x !== b));
};

const bookNow = $("confirm").onclick;
$("confirm").onclick = () => {
  const db = load();
  if (!curTime || slotState(db, curTime) !== "free") return drawTimes();
  if (db.bookings.some(x => x.patient === me.id && x.date === curDate && x.time === curTime))
    return alert("Та энэ өдөр, цагт өөр эмчид цаг авсан байна.");
  order = { doc: curDoc, date: curDate, time: curTime, no: "T" + String(Date.now()).slice(-8) };
  bank = null;
  $("payForm").reset(); $("payNow").disabled = true; payTab(true);
  $("bankPane").querySelectorAll("button").forEach(x => x.classList.add("light"));
  $("payInfo").textContent = `${doctor(curDoc).name} эмч · ${curDate} ${curTime}`;
  $("payStep").hidden = false; $("payDone").hidden = true; $("payBox").hidden = false;
  qrDraw($("qr"), `TEST ONLY - NOT A PAYMENT ${FEE} MNT ${order.no}`);
};
const closePay = () => { order = null; $("payBox").hidden = true; };
$("payClose").onclick = $("payOk").onclick = closePay;

async function mailReceipt(info) {
  const state = $("mailState");
  state.textContent = "Имэйл илгээж байна...";
  try {
    if (!OTP_URL) throw new Error("Имэйлийн үйлчилгээ холбогдоогүй.");
    const r = await fetch(OTP_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "receipt", ...info }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Алдаа " + r.status);
    state.textContent = "📧 " + info.email + " руу илгээх хүсэлт хүлээн авлаа. Spam хавтсаа ч шалгаарай.";
  } catch (e) { state.textContent = "⚠️ Имэйл илгээгдсэнгүй: " + e.message + " Цаг захиалга хэвээр байна."; }
}

$("payForm").onsubmit = e => {
  e.preventDefault();
  const o = order; if (!o) return;
  const fail = t => $("payErr").textContent = t;
  if (!$("payCheck").checked) return fail("«Төлбөрөө төлсөн» гэснийг чагтална уу.");
  const email = $("payEmail").value.trim().toLowerCase(), byBank = !$("bankPane").hidden;
  const user = load().users.find(u => u.id === me.id);
  if (byBank && !bank) return fail("Банкны апп-аа сонгоно уу.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Имэйл хаягаа зөв оруулна уу.");
  if (!user || user.pass !== $("payPass").value) return fail("Сайтын бүртгэлийн нууц үг буруу байна.");
  order = null;
  // Төлөх хооронд цаг захиалагдсан эсэхийг дахин шалгана
  if (o.doc !== curDoc || o.date !== curDate || o.time !== curTime || slotState(load(), o.time) !== "free") {
    closePay(); toast("⚠️ Энэ цаг боломжгүй болсон. Дахин сонгоно уу."); return drawTimes();
  }
  bookNow();
  const db = load();
  const b = db.bookings.find(x => x.patient === me.id && x.doc === o.doc && x.date === o.date && x.time === o.time);
  if (!b) return closePay();
  const method = byBank ? bank : "QR код";
  Object.assign(b, { paid: FEE, payNo: o.no, method }); save(db); refresh();
  const d = doctor(o.doc);
  $("receipt").textContent = `Дугаар: ${o.no}\nЭмч: ${d.name} (${d.deptName})\nЦаг: ${o.date} ${o.time}\nДүн: ${money}\nХэлбэр: ${method}\nТөлөв: ✅ Төлсөн (туршилт)\nБодит төлбөр хийгдээгүй.`;
  $("payStep").hidden = true; $("payDone").hidden = false;
  mailReceipt({ email, no: o.no, doctor: d.name, date: o.date, time: o.time, method });
};
