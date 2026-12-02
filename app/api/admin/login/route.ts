import { connection } from "next/server";
import { clearFails, recordFail, startSession, throttled, verifyPassword } from "@/lib/auth";
import { bad, clientIp, ok } from "@/lib/http";

export async function POST(req: Request) {
  await connection();
  const ip = clientIp(req);
  if (throttled(ip)) return bad("ลองผิดหลายครั้ง กรุณารอ 15 นาที", 429);
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  if (!password || !(await verifyPassword(password))) { recordFail(ip); return bad("รหัสผ่านไม่ถูกต้อง", 401); }
  clearFails(ip);
  await startSession();
  return ok();
}
