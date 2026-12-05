// ===== Самбар, мэдэгдэл, хайлт, landing хэсгүүд, animation =====
const stamp = () => { const n = new Date(); return ymd(n) + " " + pad(n.getHours()) + ":" + pad(n.getMinutes()); };
const when = b => new Date(b.date + "T" + b.time);
const byTime = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
const initials = n => esc(n.split(" ").map(s => s[0] || "").join("").slice(0, 2).toUpperCase());
const patientOf = (db, id) => db.users.find(u => u.id === id) || { name: "Өвчтөн", phone: "—" };
function statusOf(b) {
  if (b.status === "cancelled") return ["cancel", "Цуцлагдсан"];
  if (b.status === "done") return ["done", "Дууссан"];
  if (when(b) < new Date()) return ["past", "Хугацаа өнгөрсөн"];
  return b.status === "confirmed" ? ["ok", "Баталгаажсан"] : ["wait", "Хүлээгдэж буй"];
}
const pill = b => { const [c, t] = statusOf(b); return `<span class="pill ${c}">${t}</span>` + (b.paid ? ` <span class="pill done">${b.paid.toLocaleString("en-US")}₮ төлсөн (туршилт)</span>` : ""); };
function note(db, to, text) { (db.notes = db.notes || []).push({ to, text, at: stamp(), read: false }); }

// --- Самбарын бүтэц ---
$("patientView").insertAdjacentHTML("afterbegin", '<div class="panel welcome" id="pWelcome"></div>');
$("doctorView").insertAdjacentHTML("afterbegin", '<div class="panel welcome" id="dWelcome"></div>');
$("patients").previousElementSibling.insertAdjacentHTML("beforebegin", `
  <div class="cols">
    <div class="panel"><h3>Өдрийн хуваарь</h3><input type="date" id="dayPick" aria-label="Өдөр"><div id="schedule"></div></div>
    <div class="panel"><h3>Ирэх 7 хоногийн захиалга</h3><div class="chart" id="chart"></div><h3>Сул цагууд</h3><div class="slots" id="slots"></div></div>
  </div>`);
$("dayPick").value = ymd(new Date());
$("dayPick").onchange = () => refresh();
$("depts").insertAdjacentHTML("beforebegin", `
  <div class="filters"><input id="search" type="search" placeholder="Эмч, тасаг хайх..." aria-label="Хайх">
  <select id="sort" aria-label="Эрэмбэлэх"><option value="">Үндсэн эрэмбэ</option><option value="name">Нэрээр</option><option value="rate">Үнэлгээгээр</option></select></div>`);

// --- Хайлт, шүүлт ---
const score = id => { const r = (load().ratings || []).filter(x => x.doc === id); return r.length ? r.reduce((s, x) => s + x.stars, 0) / r.length : 0; };
function filterDoctors() {
  const q = $("search").value.trim().toLowerCase(), sort = $("sort").value;
  if (!q && !curDept) { $("doctorSection").hidden = true; return; }
  const list = activeDocs().filter(d => q ? (d.name + " " + d.deptName).toLowerCase().includes(q) : d.dept === curDept);
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "mn"));
  if (sort === "rate") list.sort((a, b) => score(b.id) - score(a.id));
  $("doctorSection").hidden = false;
  $("deptTitle").textContent = q ? "Хайлтын үр дүн" : DEPTS.find(d => d.id === curDept).name + " тасгийн эмч нар";
  $("doctors").innerHTML = list.length ? list.map(d => `<button class="card" data-doc="${d.id}"></button>`).join("") : "<p>Илэрц олдсонгүй.</p>";
  decorate();
}
$("search").oninput = filterDoctors;
$("sort").onchange = filterDoctors;
const deptPrev = $("depts").onclick;
$("depts").onclick = e => { if (!e.target.closest("[data-dept]")) return; $("search").value = ""; deptPrev(e); filterDoctors(); };

// --- Өвчтөн: удахгүй болох ба түүх ---
drawMyBookings = function () {
  const db = load();
  const all = [...db.bookings, ...(db.cancelled || [])].filter(b => b.patient === me.id).sort(byTime);
  const live = b => !b.status || b.status === "confirmed";
  const next = all.filter(b => live(b) && when(b) >= new Date());
  const old = all.filter(b => !next.includes(b)).reverse();
  const row = (b, upcoming) => {
    const d = doctor(b.doc), r = (db.ratings || []).find(x => x.doc === d.id && x.patient === me.id);
    return `<div class="row"><div class="who"><span class="mini">${initials(d.name)}</span><div><b>${d.name}</b> · ${d.deptName} ${pill(b)}<br>📅 ${b.date} ⏰ ${b.time} · 📞 ${d.phone}
      ${upcoming ? "" : `<div class="rate">Үнэлгээ: ${[1,2,3,4,5].map(n => `<button data-star="${n}" data-for="${d.id}" aria-label="${n} од">${r && n <= r.stars ? "★" : "☆"}</button>`).join("")}
      ${r ? `<button class="btn light small" data-review="${d.id}">Сэтгэгдэл</button>` : ""}</div>`}</div></div>
      <div class="acts"><button class="btn small" data-chat="${d.id}">Чат</button>${upcoming ? `<button class="btn light small" data-cancel="${b.id}">Цуцлах</button>` : ""}</div></div>`;
  };
  $("myBookings").innerHTML = `<h3>Удахгүй болох</h3>${next.map(b => row(b, true)).join("") || "<p>Одоогоор авсан цаг алга.</p>"}
    <h3>Цагийн түүх</h3>${old.map(b => row(b, false)).join("") || "<p>Түүх хоосон байна.</p>"}`;
};
const bookClick = $("myBookings").onclick;
$("myBookings").onclick = e => {
  const s = e.target.closest("[data-star]"), v = e.target.closest("[data-review]"), x = e.target.closest("[data-cancel]");
  if (s || v) {
    const db = load(), id = s ? s.dataset.for : v.dataset.review;
    db.ratings = db.ratings || [];
    let r = db.ratings.find(q => q.doc === id && q.patient === me.id);
    if (s) { if (!r) db.ratings.push(r = { doc: id, patient: me.id }); r.stars = +s.dataset.star; }
    else { const t = prompt("Сэтгэгдлээ бичнэ үү:", r.text || ""); if (t === null) return; r.text = t.trim().slice(0, 200); }
    save(db); refresh(); filterDoctors(); return;
  }
  const old = x && load().bookings.find(b => b.id === x.dataset.cancel);
  bookClick(e);
  if (old && !load().bookings.some(b => b.id === old.id)) {
    const db = load();
    (db.cancelled = db.cancelled || []).push({ ...old, status: "cancelled" });
    note(db, old.doc, `${patientOf(db, me.id).name} ${old.date} ${old.time} цагаа цуцаллаа.`);
    save(db); refresh();
  }
};

// --- Захиалгын цонх: үнэлгээ, сэтгэгдэл, мэдэгдэл ---
$("mInfo").insertAdjacentHTML("afterend", '<div id="reviews"></div>');
const openBase = openBooking;
openBooking = function (id) {
  openBase(id);
  const list = (load().ratings || []).filter(r => r.doc === id && r.text);
  $("reviews").innerHTML = `<span class="stars">${rating(id)}</span>` + list.slice(-3).map(r => `<p class="review">“${esc(r.text)}” — ${"★".repeat(r.stars)}</p>`).join("");
};
const confirmPrev = $("confirm").onclick;
$("confirm").onclick = () => {
  const n = load().bookings.length;
  confirmPrev();
  const db = load();
  if (db.bookings.length > n) {
    const b = db.bookings[db.bookings.length - 1];
    note(db, b.doc, `Шинэ захиалга: ${patientOf(db, b.patient).name}, ${b.date} ${b.time}`);
    note(db, b.patient, `Захиалга бүртгэгдлээ: ${doctor(b.doc).name}, ${b.date} ${b.time}`);
    save(db); refresh();
  }
};

// --- Эмчийн самбар ---
function drawDoctor() {
  const db = load(), day = $("dayPick").value || ymd(new Date());
  const mine = db.bookings.filter(b => b.doc === me.id);
  const list = mine.filter(b => b.date === day).sort(byTime);
  $("schedule").innerHTML = list.map(b => {
    const p = patientOf(db, b.patient), done = b.status === "done";
    return `<div class="row"><div><b>${b.time}</b> · ${esc(p.name)} ${pill(b)}<br>📞 ${esc(p.phone)}</div><div class="acts">
      ${!done && b.status !== "confirmed" ? `<button class="btn small" data-act="confirmed" data-id="${b.id}">Батлах</button>` : ""}
      ${!done ? `<button class="btn small" data-act="done" data-id="${b.id}">Дуусгах</button><button class="btn light small" data-act="cancelled" data-id="${b.id}">Цуцлах</button>` : ""}</div></div>`;
  }).join("") || "<p>Энэ өдөр захиалга алга.</p>";
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return ymd(d); });
  const counts = days.map(d => mine.filter(b => b.date === d).length), max = Math.max(1, ...counts);
  $("chart").innerHTML = days.map((d, i) => `<div><b>${counts[i]}</b><i style="height:${counts[i] / max * 90 + 4}px"></i><small>${d.slice(5)}</small></div>`).join("");
  $("slots").innerHTML = TIMES.filter(t => new Date(day + "T" + t) > new Date() && !mine.some(b => b.date === day && b.time === t) && !demoBusy(me.id, day, t))
    .map(t => `<span>${t}</span>`).join("") || "<p>Сул цаг алга.</p>";
}
$("schedule").onclick = e => {
  const a = e.target.closest("[data-act]"); if (!a) return;
  const db = load(), b = db.bookings.find(x => x.id === a.dataset.id), act = a.dataset.act;
  if (!b || (act === "cancelled" && !confirm("Энэ захиалгыг цуцлах уу?"))) return;
  b.status = act;
  if (act === "cancelled") { db.bookings = db.bookings.filter(x => x !== b); (db.cancelled = db.cancelled || []).push(b); }
  const word = { confirmed: "баталгаажлаа", done: "дууслаа", cancelled: "цуцлагдлаа" }[act];
  note(db, b.patient, `${doctor(me.id).name} эмч: ${b.date} ${b.time} цаг ${word}.`);
  save(db); refresh();
};

// --- Мэндчилгээ, профайл ---
function welcome() {
  const doc = me.role === "doctor", db = load();
  const p = doc ? doctor(me.id) : patientOf(db, me.id);
  $(doc ? "dWelcome" : "pWelcome").innerHTML = `<span class="mini big">${initials(p.name)}</span><div><h2>Сайн байна уу, ${esc(p.name)}!</h2>
    <p>${doc ? p.deptName + " тасгийн эмч" : "Өвчтөн"} · 📞 ${esc(p.phone)} ${doc ? "· " + rating(me.id) : ""}</p></div>`;
}

// --- Мэдэгдлийн төв ---
document.querySelector("header > div").insertAdjacentHTML("afterbegin", '<button id="bell" class="btn small ghost" aria-label="Мэдэгдэл">🔔<span class="badge" id="bellN" hidden></span></button>');
$("app").insertAdjacentHTML("beforeend", '<div id="noteBox" hidden></div>');
function drawNotes() {
  const list = (load().notes || []).filter(n => n.to === me.id).reverse();
  const n = list.filter(x => !x.read).length;
  $("bellN").hidden = !n; $("bellN").textContent = n;
  $("noteBox").innerHTML = "<b>Мэдэгдэл</b>" + (list.slice(0, 15).map(x => `<p class="${x.read ? "" : "new"}">${esc(x.text)}<small>${x.at}</small></p>`).join("") || "<p>Мэдэгдэл алга.</p>");
}
$("bell").onclick = e => {
  e.stopPropagation();
  const box = $("noteBox"); box.hidden = !box.hidden;
  if (box.hidden) { const db = load(); (db.notes || []).forEach(n => { if (n.to === me.id) n.read = true; }); save(db); }
  drawNotes();
};

// --- Тоолуурын animation ---
const shownCounts = new Map();
function countUp() {
  document.querySelectorAll("main:not([hidden]) .stat b").forEach((el, i) => {
    const v = el.textContent, key = me.id + i;
    if (!/^\d+$/.test(v) || shownCounts.get(key) === v) return;
    shownCounts.set(key, v);
    const t0 = performance.now();
    (function step(t) { const k = Math.min(1, (t - t0) / 700); el.textContent = Math.round(+v * k); if (k < 1) requestAnimationFrame(step); })(t0);
  });
}
const refreshPrev = refresh;
refresh = function () { refreshPrev(); if (!me) return; welcome(); drawNotes(); if (me.role === "doctor") drawDoctor(); countUp(); };

// --- Landing: цэс, тасгууд, FAQ, холбоо барих ---
const nav = $("landing").querySelector(".nav");
nav.querySelector("b").insertAdjacentHTML("afterend", '<button id="burger" aria-label="Цэс">☰</button><nav id="links"><a href="#sDepts">Тасгууд</a><a href="#sFaq">Асуулт хариулт</a><a href="#sContact">Холбоо барих</a></nav>');
$("burger").onclick = () => $("links").classList.toggle("open");
$("links").onclick = () => $("links").classList.remove("open");
$("landing").insertAdjacentHTML("beforeend", `
  <section class="band reveal" id="sDepts"><h2>Тасгууд</h2><div class="grid">${DEPTS.map(d => `<button class="glass" data-go="${d.id}"><span>${d.icon}</span><b>${d.name}</b><small>5 эмч</small></button>`).join("")}</div></section>
  <section class="band reveal" id="sFaq"><h2>Асуулт хариулт</h2>
    <details class="glass"><summary>Цаг яаж авах вэ?</summary><p>Бүртгүүлж нэвтрээд тасаг, эмч, сар, өдөр, цагаа сонгоно.</p></details>
    <details class="glass"><summary>Цагаа цуцалж болох уу?</summary><p>Болно. «Миний авсан цагууд» хэсгээс цуцална.</p></details>
    <details class="glass"><summary>Туслах онош тавих уу?</summary><p>Үгүй. Туслах зөвхөн сайтын тухай бэлэн хариулт өгнө.</p></details></section>
  <section class="band reveal" id="sContact"><h2>Холбоо барих</h2><div class="glass"><p>Түргэн тусламж: <b>103</b></p><p>Энэ бол сургалтын туршилтын сайт. Эмч нарын нэр, утас зохиомол.</p></div></section>`);
$("sDepts").onclick = e => { const b = e.target.closest("[data-go]"); if (b) { curDept = b.dataset.go; scrollTo(0, 0); $("enter").click(); } };
const startPrev = start;
start = function () { $("search").value = ""; startPrev(); scrollTo(0, 0); if (me.role === "patient") filterDoctors(); };
$("auth").querySelector(".auth-box").insertAdjacentHTML("beforeend", '<button type="button" class="link" id="home">← Нүүр хуудас</button>');
$("home").onclick = () => { $("auth").hidden = true; $("landing").hidden = false; };

// --- Scroll animation, 3D tilt, ачаалах дэлгэц ---
const io = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { threshold: .12 });
document.querySelectorAll(".reveal").forEach(el => io.observe(el));
if (matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches) {
  document.addEventListener("mousemove", e => {
    const c = e.target.closest("button.card,.glass[data-go]"); if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    c.style.transform = `perspective(600px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
  });
  document.addEventListener("mouseout", e => { const c = e.target.closest("button.card,.glass[data-go]"); if (c && !c.contains(e.relatedTarget)) c.style.transform = ""; });
}
Object.assign(EN, {
  "Асуулт хариулт":"FAQ","Холбоо барих":"Contact","Цаг яаж авах вэ?":"How do I book?","Цагаа цуцалж болох уу?":"Can I cancel?","Туслах онош тавих уу?":"Does the assistant diagnose?",
  "Бүртгүүлж нэвтрээд тасаг, эмч, сар, өдөр, цагаа сонгоно.":"Sign in, then choose department, doctor, month, day and time.",
  "Болно. «Миний авсан цагууд» хэсгээс цуцална.":"Yes, from “My appointments”.","Үгүй. Туслах зөвхөн сайтын тухай бэлэн хариулт өгнө.":"No. It only gives preset answers about this site.",
  "Түргэн тусламж:":"Ambulance:","Энэ бол сургалтын туршилтын сайт. Эмч нарын нэр, утас зохиомол.":"This is a student demo. Doctor names and phones are fictional.",
  "Удахгүй болох":"Upcoming","Цагийн түүх":"History","Түүх хоосон байна.":"No history yet.","Хүлээгдэж буй":"Pending","Баталгаажсан":"Confirmed","Дууссан":"Completed","Цуцлагдсан":"Cancelled","Хугацаа өнгөрсөн":"Expired",
  "Өдрийн хуваарь":"Daily schedule","Ирэх 7 хоногийн захиалга":"Next 7 days","Сул цагууд":"Free slots","Энэ өдөр захиалга алга.":"No bookings this day.","Сул цаг алга.":"No free slots.",
  "Батлах":"Confirm","Дуусгах":"Complete","Мэдэгдэл":"Notifications","Мэдэгдэл алга.":"No notifications.","Үндсэн эрэмбэ":"Default order","Нэрээр":"By name","Үнэлгээгээр":"By rating",
  "Хайлтын үр дүн":"Search results","Илэрц олдсонгүй.":"No results.","Сэтгэгдэл":"Review","← Нүүр хуудас":"← Home"
});
translate();
if (me) { refresh(); if (me.role === "patient") filterDoctors(); }
const loader = $("loader");
setTimeout(() => { loader.classList.add("gone"); setTimeout(() => loader.remove(), 500); }, 600);
