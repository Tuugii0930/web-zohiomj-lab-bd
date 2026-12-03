// ===== Админ: нэвтрэх ба удирдлагын самбар =====
const ADMIN = { user: "admin", pass: "admin123" };   // зөвхөн туршилтын зориулалттай

document.querySelector("#auth .tabs").insertAdjacentHTML("beforeend", '<button type="button" id="tabA">Админ</button>');
$("fPass").insertAdjacentHTML("beforebegin", '<input id="fAdmin" placeholder="Админы нэр" autocomplete="username" hidden>');
$("docHint").insertAdjacentHTML("afterend", '<p class="hint" id="adminHint" hidden>Туршилтын админ: <b>admin</b> / <b>admin123</b></p>');
const authBase = drawAuth;
drawAuth = function () {
  authBase();
  const a = role === "admin";
  $("tabA").classList.toggle("on", a);
  $("fAdmin").hidden = $("adminHint").hidden = !a;
  if (a) {
    $("fName").hidden = $("fPhone").hidden = $("fDoctor").hidden = $("switchMode").hidden = $("docHint").hidden = true;
    $("authBtn").textContent = "Нэвтрэх";
  }
};
$("tabA").onclick = () => { role = "admin"; drawAuth(); };
const submitBase = $("authForm").onsubmit;
$("authForm").onsubmit = e => {
  if (role !== "admin") return submitBase(e);
  e.preventDefault();
  if ($("fAdmin").value.trim() !== ADMIN.user || $("fPass").value !== ADMIN.pass)
    return $("authErr").textContent = "Админы нэр эсвэл нууц үг буруу.";
  login({ role: "admin", id: "admin" });
};

$("doctorView").insertAdjacentHTML("afterend", `
<main id="adminView" hidden>
  <h2>Админы самбар</h2>
  <div class="stats" id="aStats"></div>
  <div class="panel"><h3>Тасаг тус бүрийн захиалга</h3><div class="chart" id="aChart"></div></div>
  <div class="tabs atabs"><button data-tab="b" class="on">Захиалга</button><button data-tab="p">Өвчтөн</button><button data-tab="d">Эмч</button></div>
  <input id="aSearch" type="search" placeholder="Нэр, утас, огноогоор хайх..." aria-label="Хайх">
  <div class="panel" id="aList"></div>
</main>`);
let aTab = "b";
function drawAdmin() {
  const db = load(), q = $("aSearch").value.trim().toLowerCase();
  const all = [...db.bookings, ...(db.cancelled || [])].sort(byTime).reverse();
  $("aStats").innerHTML = [["Нийт өвчтөн", db.users.length], ["Нийт эмч", DOCTORS.length], ["Идэвхтэй захиалга", db.bookings.filter(b => b.status !== "done" && when(b) >= new Date()).length], ["Цуцлагдсан", (db.cancelled || []).length]]
    .map(([t, v]) => `<div class="stat"><b>${v}</b>${t}</div>`).join("");
  const counts = DEPTS.map(d => db.bookings.filter(b => doctor(b.doc).dept === d.id).length), max = Math.max(1, ...counts);
  $("aChart").innerHTML = DEPTS.map((d, i) => `<div><b>${counts[i]}</b><i style="height:${counts[i] / max * 80 + 4}px"></i><small>${d.icon} ${d.name}</small></div>`).join("");
  const match = s => s.toLowerCase().includes(q);
  let rows;
  if (aTab === "b") rows = all.map(b => {
    const p = patientOf(db, b.patient), d = doctor(b.doc);
    const open = b.status !== "cancelled" && b.status !== "done";
    return [`${p.name} ${p.phone} ${d.name} ${d.deptName} ${b.date}`, `<div><b>${esc(p.name)}</b> → ${d.name} (${d.deptName}) ${pill(b)}<br>📅 ${b.date} ⏰ ${b.time} · 📞 ${esc(p.phone)}</div>
      <div class="acts">${open && b.status !== "confirmed" ? `<button class="btn small" data-a="confirm" data-id="${b.id}">Батлах</button>` : ""}${open ? `<button class="btn light small" data-a="cancel" data-id="${b.id}">Цуцлах</button>` : ""}</div>`];
  });
  else if (aTab === "p") rows = db.users.map(u => [`${u.name} ${u.phone}`, `<div><b>${esc(u.name)}</b><br>📞 ${esc(u.phone)} · Захиалга: ${db.bookings.filter(b => b.patient === u.id).length}</div>
      <div class="acts"><button class="btn light small" data-a="remove" data-id="${u.id}">Устгах</button></div>`]);
  else rows = DOCTORS.map(d => [`${d.name} ${d.phone} ${d.deptName}`, `<div><b>${d.name}</b> · ${d.deptName}<br>📞 ${d.phone} · Захиалга: ${db.bookings.filter(b => b.doc === d.id).length}</div><div class="stars">${rating(d.id)}</div>`]);
  $("aList").innerHTML = rows.filter(r => match(r[0])).map(r => `<div class="row">${r[1]}</div>`).join("") || "<p>Илэрц алга.</p>";
}
$("aSearch").oninput = drawAdmin;
$("adminView").querySelector(".atabs").onclick = e => {
  const t = e.target.closest("[data-tab]"); if (!t) return;
  aTab = t.dataset.tab;
  t.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === t));
  drawAdmin();
};
$("aList").onclick = e => {
  const a = e.target.closest("[data-a]"); if (!a) return;
  const db = load(), id = a.dataset.id, act = a.dataset.a;
  if (act === "remove") {
    if (!confirm("Энэ өвчтөн болон түүний бүх мэдээллийг устгах уу?")) return;
    db.users = db.users.filter(u => u.id !== id);
    ["bookings", "cancelled", "messages", "ratings"].forEach(k => db[k] = (db[k] || []).filter(x => x.patient !== id));
    db.notes = (db.notes || []).filter(n => n.to !== id);
  } else {
    const b = db.bookings.find(x => x.id === id);
    if (!b || (act === "cancel" && !confirm("Энэ захиалгыг цуцлах уу?"))) return;
    b.status = act === "cancel" ? "cancelled" : "confirmed";
    if (act === "cancel") { db.bookings = db.bookings.filter(x => x !== b); (db.cancelled = db.cancelled || []).push(b); }
    const text = `Админ: ${b.date} ${b.time} цаг ${act === "cancel" ? "цуцлагдлаа" : "баталгаажлаа"}.`;
    note(db, b.patient, text); note(db, b.doc, text);
  }
  save(db); drawAdmin();
};

function showAdmin() {
  ["landing", "auth", "patientView", "doctorView", "dock", "contacts", "bell", "noteBox"].forEach(i => $(i).hidden = true);
  $("app").hidden = $("adminView").hidden = false;
  $("who").textContent = "Админ";
  drawAdmin();
}
const startAll = start;
start = function () { if (me.role === "admin") { showAdmin(); scrollTo(0, 0); } else startAll(); };
const refreshAll = refresh;
refresh = function () {
  if (!me) return;
  if (me.role === "admin") return drawAdmin();
  // Админ устгасан өвчтөнийг системээс гаргана
  if (me.role === "patient" && !load().users.some(u => u.id === me.id)) { sessionStorage.removeItem("me"); me = null; return location.reload(); }
  refreshAll();
};
Object.assign(EN, { "Админ":"Admin","Админы самбар":"Admin dashboard","Тасаг тус бүрийн захиалга":"Bookings by department","Захиалга":"Bookings","Нийт эмч":"Total doctors","Идэвхтэй захиалга":"Active bookings","Устгах":"Delete","Илэрц алга.":"No results." });
translate();
try { const s = JSON.parse(sessionStorage.getItem("me")); if (s && s.role === "admin") { me = s; start(); } } catch (e) {}
