import { z } from "zod";
import { prisma } from "@/lib/db";
import { bad, ok } from "@/lib/http";
import { connection } from "next/server";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(6).max(30),
  lineId: z.string().trim().max(60).optional(),
  service: z.string().trim().min(1).max(80),
  location: z.string().trim().min(1).max(200),
  details: z.string().trim().max(2000).optional(),
  website: z.string().max(0).optional(), // honeypot
});

export async function POST(req: Request) {
  await connection();
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("ข้อมูลไม่ครบหรือไม่ถูกต้อง");
  if (!prisma) return bad("ระบบยังไม่เปิดรับข้อมูล (โหมดพรีวิว)", 503);
  const { website: _h, ...data } = p.data;
  await prisma.inquiry.create({ data });
  return ok();
}
