import { z } from "zod";
import { changePassword, verifyPassword } from "@/lib/auth";
import { bad, guard, ok } from "@/lib/http";

const schema = z.object({ current: z.string(), next: z.string().min(8).max(100) });
export async function POST(req: Request) {
  const g = await guard(); if (g) return g;
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร");
  if (!(await verifyPassword(p.data.current))) return bad("รหัสผ่านปัจจุบันไม่ถูกต้อง", 401);
  await changePassword(p.data.next);
  return ok();
}
