/** Push a LINE message to the owner when a new inquiry arrives. No-op unless both env vars are set. Never throws. */
export async function notifyInquiry(i: { name: string; phone: string; lineId?: string; service: string; location: string; details?: string }) {
  const token = process.env.LINE_CHANNEL_TOKEN, to = process.env.LINE_NOTIFY_TO;
  if (!token || !to) return;
  const text = [
    "🔔 มีลูกค้าติดต่อเข้ามาใหม่", `ชื่อ: ${i.name}`, `โทร: ${i.phone}`, i.lineId ? `LINE: ${i.lineId}` : "",
    `งาน: ${i.service}`, `พื้นที่: ${i.location}`, i.details ? `รายละเอียด: ${i.details.slice(0, 500)}` : "",
  ].filter(Boolean).join("\n");
  try {
    await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ to, messages: [{ type: "text", text }] }),
      signal: AbortSignal.timeout(5000),
    });
  } catch { /* notification is best-effort; the inquiry is already saved */ }
}

/** Security alert to the company LINE (login lockouts, admin sign-ins). Same env vars as above; no-op when unset; never throws. */
export async function notifySecurity(message: string) {
  const token = process.env.LINE_CHANNEL_TOKEN, to = process.env.LINE_NOTIFY_TO;
  if (!token || !to) return;
  try {
    await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ to, messages: [{ type: "text", text: `🔐 ${message}`.slice(0, 900) }] }),
      signal: AbortSignal.timeout(5000),
    });
  } catch { /* best-effort */ }
}
