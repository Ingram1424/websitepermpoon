import { connection } from "next/server";
import { isAdmin } from "./auth";
import { prisma } from "./db";

export const bad = (msg: string, status = 400) => Response.json({ success: false, error: msg }, { status });
export const ok = (extra: object = {}) => Response.json({ success: true, ...extra });

/** Admin gate + DB availability. Returns a Response to short-circuit, or null to continue. */
export async function guard(needDb = true) {
  await connection();
  if (!(await isAdmin())) return bad("unauthorized", 401);
  if (needDb && !prisma) return bad("โหมดพรีวิว: ยังไม่ได้ต่อฐานข้อมูล จึงบันทึกหรือแก้ไขข้อมูลไม่ได้", 503);
  return null;
}
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
