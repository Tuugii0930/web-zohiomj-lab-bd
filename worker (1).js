// Cloudflare Worker: нэвтрэх код үүсгэж, Sent.dm-ээр илгээж, шалгана. GitHub руу оруулах шаардлагагүй.
// Variables: SENT_API_KEY (Secret), TEMPLATE_ID, ALLOWED_PHONES (ж: 88112233,99001122), LIVE ("true" бол бодитоор илгээнэ)
// CODE_PARAM: template-ийн хувьсагчийн нэр (бичээгүй бол "code")
// KV binding: OTP
const ORIGIN = "https://tuugii0930.github.io";

export default {
  async fetch(request, env) {
    const cors = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
    const reply = (status, data) => new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST" || request.headers.get("Origin") !== ORIGIN) return reply(403, { error: "Хандах эрхгүй." });

    let d;
    try { d = await request.json(); } catch { return reply(400, { error: "Буруу хүсэлт." }); }
    // Туршилтын баримтыг имэйлээр илгээх (Resend). Variables: RESEND_API_KEY (Secret), ALLOWED_EMAILS
    if (d?.action === "receipt") {
      const email = String(d.email || "").trim().toLowerCase();
      const mails = (env.ALLOWED_EMAILS || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
      if (!mails.includes(email)) return reply(403, { error: "Энэ имэйлд илгээх зөвшөөрөлгүй." });
      if (await env.OTP.get("mail:" + email)) return reply(429, { error: "1 минут хүлээнэ үү." });
      await env.OTP.put("mail:" + email, "1", { expirationTtl: 60 });
      const c = v => String(v || "").replace(/\s+/g, " ").trim().slice(0, 60);
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "onboarding@resend.dev", to: [email], subject: "ТУРШИЛТ: цаг захиалгын баримт",
          text: `ТУРШИЛТЫН БАРИМТ - бодит төлбөр хийгдээгүй (оюутны бие даалт).\n\nДугаар: ${c(d.no)}\nЭмч: ${c(d.doctor)}\nЦаг: ${c(d.date)} ${c(d.time)}\nХураамж: 20,000 MNT (туршилт)\nХэлбэр: ${c(d.method)}`
        })
      });
      return r.ok ? reply(202, { ok: true }) : reply(502, { error: "Имэйл илгээж чадсангүй." });
    }

    const allowed = (env.ALLOWED_PHONES || "").split(",").map(s => s.trim());
    if (!/^\d{8}$/.test(d?.phone) || !allowed.includes(d.phone)) return reply(403, { error: "Энэ дугаарт код илгээх зөвшөөрөлгүй." });
    const saved = await env.OTP.get(d.phone, "json"), now = Date.now();

    if (d.action === "send") {
      if (saved && now - saved.sent < 60000) return reply(429, { error: "1 минут хүлээгээд дахин оролдоно уу." });
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
      await env.OTP.put(d.phone, JSON.stringify({ code, sent: now, exp: now + 300000, tries: 0 }), { expirationTtl: 360 });
      const live = env.LIVE === "true";
      if (!live) console.log("Туршилтын код:", code);   // зөвхөн Cloudflare Logs дотор харагдана
      const res = await fetch("https://api.sent.dm/v3/messages", {
        method: "POST",
        headers: { "x-api-key": env.SENT_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ to: ["+976" + d.phone], channel: ["sms"], template: { id: env.TEMPLATE_ID, parameters: { [env.CODE_PARAM || "code"]: code } }, sandbox: !live })
      });
      return res.ok ? reply(202, { ok: true }) : reply(502, { error: "Мессеж илгээж чадсангүй." });
    }

    if (d.action === "verify") {
      if (!saved || now > saved.exp) return reply(400, { error: "Кодын хугацаа дууссан. Дахин код авна уу." });
      if (saved.tries >= 5) return reply(429, { error: "Хэт олон буруу оролдлого. Дахин код авна уу." });
      if (d.code !== saved.code) {
        await env.OTP.put(d.phone, JSON.stringify({ ...saved, tries: saved.tries + 1 }), { expirationTtl: 360 });
        return reply(400, { error: "Код буруу байна." });
      }
      await env.OTP.delete(d.phone);
      return reply(200, { ok: true });
    }
    return reply(400, { error: "Буруу хүсэлт." });
  }
};
