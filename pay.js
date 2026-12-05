// ===== Цаг захиалгын хураамж (ТУРШИЛТ: бодит мөнгө авахгүй) =====
const FEE = 20000;
const money = FEE.toLocaleString("en-US") + "₮";

$("confirm").insertAdjacentHTML("beforebegin", `<p style="margin-top:14px">Цаг авах хураамж: <b>${money}</b></p>`);
document.body.insertAdjacentHTML("beforeend", `
<div class="overlay" id="payBox" hidden>
  <div class="modal">
    <div class="modal-head"><h2>Хураамж төлөх</h2><button class="x" id="payClose" aria-label="Хаах">✕</button></div>
    <p class="pill" style="margin:10px 0">ТУРШИЛТЫН ТӨЛБӨР · мөнгө авахгүй</p>
    <p id="payInfo"></p>
    <h2 style="margin:14px 0">${money}</h2>
    <button class="btn" id="payNow" style="width:100%">Туршилтаар төлөх</button>
  </div>
</div>`);

let order = null;   // төлбөр хүлээж буй цаг
const bookNow = $("confirm").onclick;
$("confirm").onclick = () => {
  const db = load();
  if (!curTime || slotState(db, curTime) !== "free") return drawTimes();
  if (db.bookings.some(x => x.patient === me.id && x.date === curDate && x.time === curTime))
    return alert("Та энэ өдөр, цагт өөр эмчид цаг авсан байна.");
  order = { doc: curDoc, date: curDate, time: curTime };
  $("payInfo").textContent = `${doctor(curDoc).name} эмч · ${curDate} ${curTime}`;
  $("payBox").hidden = false;
};
$("payClose").onclick = () => { order = null; $("payBox").hidden = true; };
$("payNow").onclick = () => {
  const o = order; if (!o) return;
  order = null; $("payBox").hidden = true;
  // Төлөх хооронд сонголт өөрчлөгдсөн, цаг захиалагдсан эсэхийг дахин шалгана
  if (o.doc !== curDoc || o.date !== curDate || o.time !== curTime || slotState(load(), o.time) !== "free") {
    toast("⚠️ Энэ цаг боломжгүй болсон. Дахин сонгоно уу."); return drawTimes();
  }
  bookNow();
  const db = load();
  const b = db.bookings.find(x => x.patient === me.id && x.doc === o.doc && x.date === o.date && x.time === o.time);
  if (b) { b.paid = FEE; save(db); refresh(); }
};
