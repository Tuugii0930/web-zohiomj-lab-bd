// ===== Нэмэлт: 3D, профайл, үнэлгээ, статистик, туслах, dark mode, хэл =====
const store = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k,v){ try { localStorage.setItem(k,v); } catch(e){} }
};

// --- Landing ---
document.body.insertAdjacentHTML("afterbegin", `
<section id="landing">
  <div class="nav"><b>🏥 Эрүүл Амьдрал эмнэлэг</b><div class="tools"></div></div>
  <div class="hero">
    <div><h1>Таны эрүүл мэнд, нэг товшилтын зайд</h1>
    <p>6 тасгийн 30 эмчээс сонгож, цагаа онлайнаар аваад эмчтэйгээ шууд чатлаарай.</p>
    <button class="btn" id="enter">Цаг авах →</button></div>
    <div class="scene"><canvas id="heart"></canvas><div class="orbit" id="orbit">
      <span style="left:4%;top:12%">🩺</span><span style="right:6%;top:8%;animation-delay:-1s">💊</span>
      <span style="left:8%;bottom:14%;animation-delay:-2s">🦷</span><span style="right:4%;bottom:20%;animation-delay:-3s">🧬</span></div></div>
  </div>
</section>`);
$("auth").hidden = true;
$("enter").onclick = () => { $("landing").hidden = true; $("auth").hidden = false; };

// --- 3D зүрх (canvas дээр цэгүүдийг эргүүлж проекцлоно) ---
const pts = [];
for (let i = 0; i < 46; i++) {
  const v = Math.PI * (i + .5) / 46, r = Math.sin(v);
  for (let j = 0, n = Math.max(6, Math.round(80 * r)); j < n; j++) {
    const t = 2 * Math.PI * j / n;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
    const s = Math.sqrt(r);
    pts.push([x * s, y * s + 2, 8 * Math.cos(v)]);
  }
}
const sparks = Array.from({length: 60}, () => [Math.random(), Math.random(), .3 + Math.random()]);
const cv = $("heart"), cx = cv.getContext("2d");
let mx = 0, my = 0, ax = 0, ay = 0;
addEventListener("mousemove", e => {
  mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
  $("orbit").style.transform = `translate(${mx * -30}px,${my * -30}px)`;
});
function beat(ms) {
  requestAnimationFrame(beat);
  if ($("landing").hidden) return;
  const w = cv.clientWidth, h = cv.clientHeight, d = devicePixelRatio || 1;
  if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, w, h);
  ax += (mx * 2 - ax) * .06; ay += (my - ay) * .06;
  const a = Math.sin(ms / 1800) * .7 + ax, b = ay * .8;
  sparks.forEach(([x, y, v]) => {
    cx.fillStyle = "#bff6f599";
    cx.fillRect(x * w + ax * v * 40, ((y - ms * v / 90000) % 1 + 1) % 1 * h, 2.5, 2.5);
  });
  cx.strokeStyle = "#7ff0ee66"; cx.lineWidth = 1.5;
  [.46, .38].forEach((r, i) => { cx.beginPath(); cx.ellipse(w/2, h/2, Math.min(w, h * 1.2) * r, h * .1, Math.sin(ms / 2500 + i * 2) * .5, 0, 7); cx.stroke(); });
  const k = Math.min(w, h) / 42 * (1 + .06 * Math.max(0, Math.sin(ms / 160)) ** 6);
  pts.map(([x, y, z]) => {
    const X = x * Math.cos(a) + z * Math.sin(a), Z = z * Math.cos(a) - x * Math.sin(a);
    const Y = y * Math.cos(b) - Z * Math.sin(b), Z2 = y * Math.sin(b) + Z * Math.cos(b);
    return [X, Y, Z2];
  }).sort((p, q) => p[2] - q[2]).forEach(([x, y, z]) => {
    const f = 60 / (60 - z), l = Math.max(25, Math.min(82, 52 + z * 2.6));
    cx.fillStyle = `hsl(350 90% ${l}%)`;
    cx.beginPath(); cx.arc(w/2 + x*k*f, h/2 - y*k*f, k * .42 * f, 0, 7); cx.fill();
  });
}
requestAnimationFrame(beat);

// --- Эмчийн профайл ба үнэлгээ ---
function rating(id) {
  const r = (load().ratings || []).filter(x => x.doc === id);
  return r.length ? `★ ${(r.reduce((s, x) => s + x.stars, 0) / r.length).toFixed(1)} (${r.length})` : "☆ Үнэлгээ алга";
}
function decorate() {
  document.querySelectorAll("#doctors [data-doc]").forEach(c => {
    const d = doctor(c.dataset.doc);
    c.innerHTML = `<span class="avatar">${d.name.split(" ").map(s => s[0]).join("")}</span><strong>${d.name}</strong>
      <span class="sub">${d.deptName} · эмч<br>📞 ${d.phone}</span><span class="stars">${rating(d.id)}</span>`;
  });
}
const deptClick = $("depts").onclick;
$("depts").onclick = e => { deptClick(e); decorate(); };

// --- Статистик (Dashboard) ---
["patientView", "doctorView"].forEach(id => $(id).insertAdjacentHTML("afterbegin", '<div class="stats"></div>'));
function stats() {
  const db = load(), doc = me.role === "doctor", now = new Date();
  const mine = db.bookings.filter(b => (doc ? b.doc : b.patient) === me.id);
  const next = mine.filter(b => new Date(b.date + "T" + b.time) > now).map(b => b.date + " " + b.time).sort()[0];
  const items = [
    doc ? ["Нийт өвчтөн", contactIds(db).length] : ["Сонгосон эмч", new Set(mine.map(b => b.doc)).size],
    ["Нийт захиалга", mine.length],
    doc ? ["Өнөөдрийн захиалга", mine.filter(b => b.date === ymd(now)).length] : ["Дараагийн цаг", next || "—"],
    ["Уншаагүй зурвас", db.messages.filter(isUnread).length]
  ];
  $(doc ? "doctorView" : "patientView").querySelector(".stats").innerHTML =
    items.map(([t, v]) => `<div class="stat"><b>${v}</b>${t}</div>`).join("");
}
const refreshBase = refresh;
refresh = function () { refreshBase(); if (me) stats(); };

// --- 3D календарь, амжилтын checkmark ---
function replay(el) { el.classList.remove("flip"); void el.offsetWidth; el.classList.add("flip"); }
const monthBase = $("month").onchange;
$("month").onchange = () => { monthBase(); replay($("dayBox")); };
$("days").addEventListener("click", e => { if (e.target.closest("[data-date]")) replay($("timeBox")); });
const confirmBase = $("confirm").onclick;
$("confirm").onclick = () => {
  const before = load().bookings.length;
  confirmBase();
  if (load().bookings.length > before) {
    document.body.insertAdjacentHTML("beforeend", '<div id="success"><div>✓</div></div>');
    const s = $("success"); setTimeout(() => s.remove(), 1700);
  }
};

// --- 3D туслах (бэлэн хариулттай) ---
document.body.insertAdjacentHTML("beforeend", `
<button id="bot" aria-label="Туслах">🤖</button>
<div id="botBox" hidden>
  <div class="win-head"><span>Туслах</span><button class="x" id="botX" aria-label="Хаах">✕</button></div>
  <div id="botLog"><div class="msg">Сайн байна уу! Эмнэлгийн үйлчилгээний талаар асуугаарай.</div></div>
  <div class="chips"><button>Тасгууд</button><button>Цаг авах</button><button>Ажлын цаг</button><button>Яаралтай тусламж</button></div>
  <form id="botForm"><input placeholder="Асуултаа бичнэ үү..." maxlength="200"><button class="btn small">➤</button></form>
</div>`);
function answer(q) {
  q = q.toLowerCase();
  if (/яаралтай|түргэн|urgent|emergency/.test(q)) return "Яаралтай үед 103 дугаарт түргэн тусламж дуудаарай.";
  if (/тасаг|тасгууд|depart/.test(q)) return "Тасгууд: " + DEPTS.map(d => d.name).join(", ");
  if (/ажлын|хэдэн цаг|hours/.test(q)) return "Цаг захиалга: 09:00–11:30, 14:00–16:30.";
  if (/цаг|захиал|book/.test(q)) return "Нэвтрээд тасаг → эмч → сар → өдөр → цаг сонгоно. Ногоон нь сул, улаан нь захиалагдсан.";
  if (/шүд/.test(q)) return "Шүдний тасгийг сонгоно уу.";
  return "Энэ асуултад хариулж чадахгүй байна. Цаг авсны дараа эмчтэйгээ чатаар холбогдоорой.";
}
function say(text, mine) {
  const m = document.createElement("div");
  m.className = "msg" + (mine ? " me" : ""); m.textContent = text;
  $("botLog").appendChild(m); $("botLog").scrollTop = 1e6;
}
function ask(q) { say(q, true); setTimeout(() => say(answer(q)), 350); }
$("bot").onclick = () => $("botBox").hidden = !$("botBox").hidden;
$("botX").onclick = () => $("botBox").hidden = true;
$("botBox").querySelector(".chips").onclick = e => { if (e.target.tagName === "BUTTON") ask(e.target.textContent); };
$("botForm").onsubmit = e => {
  e.preventDefault();
  const i = e.target.querySelector("input"), q = i.value.trim();
  if (q) { i.value = ""; ask(q); }
};

// --- Dark mode ба хэл ---
document.querySelectorAll(".tools").forEach(t => t.remove());
const toolsHTML = '<div class="tools"><button data-tool="dark" aria-label="Dark mode">🌙</button><button data-tool="lang">EN</button></div>';
$("landing").querySelector(".nav").insertAdjacentHTML("beforeend", toolsHTML);
document.querySelector("header > div").insertAdjacentHTML("afterbegin", toolsHTML);

const EN = {
 "Эрүүл Амьдрал эмнэлэг":"Healthy Life Hospital","Таны эрүүл мэнд, нэг товшилтын зайд":"Your health, one click away",
 "6 тасгийн 30 эмчээс сонгож, цагаа онлайнаар аваад эмчтэйгээ шууд чатлаарай.":"Choose from 30 doctors in 6 departments, book online and chat with your doctor.",
 "Цаг авах →":"Book now →","Өвчтөн":"Patient","Эмч":"Doctor","Нэвтрэх":"Sign in","Бүртгүүлэх":"Register","Шинээр бүртгүүлэх":"Create account",
 "Бүртгэлтэй юу? Нэвтрэх":"Have an account? Sign in","Гарах":"Sign out","Тасгаа сонгоно уу":"Choose a department","Миний авсан цагууд":"My appointments",
 "Миний өвчтөнүүд":"My patients","Одоогоор авсан цаг алга.":"No appointments yet.","Дотор":"Internal medicine","Зүрх судас":"Cardiology","Шүд":"Dentistry",
 "Чих хамар хоолой":"ENT","Гэмтэл":"Trauma","Мэс засал":"Surgery","5 эмч":"5 doctors","1. Сар сонгох":"1. Choose month","2. Өдөр сонгох":"2. Choose day",
 "3. Цаг сонгох":"3. Choose time","Сул":"Free","Захиалагдсан":"Booked","Таны цаг":"Yours","Өнгөрсөн":"Past","Цаг баталгаажуулах":"Confirm appointment",
 "Чат":"Chat","Чатлах":"Chat","Цуцлах":"Cancel","Үнэлгээ:":"Rate:","☆ Үнэлгээ алга":"☆ No ratings","Нийт өвчтөн":"Total patients","Сонгосон эмч":"My doctors",
 "Нийт захиалга":"Total bookings","Өнөөдрийн захиалга":"Today's bookings","Дараагийн цаг":"Next appointment","Уншаагүй зурвас":"Unread messages",
 "Туслах":"Assistant","Тасгууд":"Departments","Цаг авах":"Booking","Ажлын цаг":"Hours","Яаралтай тусламж":"Emergency"
};
const originals = new WeakMap();
let lang = store.get("lang") || "mn";
function translate() {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walk.nextNode())) {
    if (n.parentElement.closest(".msg,script,#toasts")) continue;   // хэрэглэгчийн зурвасыг орчуулахгүй
    let o = originals.get(n);
    if (!o || (n.nodeValue !== o.mn && n.nodeValue !== o.shown)) o = { mn: n.nodeValue };
    const key = o.mn.trim(), bare = key.replace(/^🏥 /, "");
    o.shown = lang === "en" && EN[bare] ? o.mn.replace(bare, EN[bare]) : o.mn;
    originals.set(n, o);
    if (n.nodeValue !== o.shown) n.nodeValue = o.shown;
  }
}
function applyPrefs() {
  document.body.classList.toggle("dark", store.get("dark") === "1");
  document.querySelectorAll('[data-tool="lang"]').forEach(b => b.textContent = lang === "en" ? "MN" : "EN");
  translate();
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-tool]"); if (!t) return;
  if (t.dataset.tool === "dark") store.set("dark", document.body.classList.contains("dark") ? "0" : "1");
  else { lang = lang === "en" ? "mn" : "en"; store.set("lang", lang); }
  applyPrefs();
});
new MutationObserver(translate).observe(document.body, { childList: true, subtree: true, characterData: true });
applyPrefs();

// Нэвтэрсэн бол landing-ийг алгасна
if (me) { $("landing").hidden = true; $("auth").hidden = true; refresh(); }
const startBase = start;
start = function () { $("landing").hidden = true; startBase(); };
