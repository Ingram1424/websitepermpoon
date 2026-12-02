import { z } from "zod";
import { prisma } from "@/lib/db";
import { bad, ok } from "@/lib/http";
import { connection } from "next/server";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(160).default(""),
  rating: z.coerce.number().int().min(3).max(5),
  comment: z.string().trim().min(5).max(1500),
  website: z.string().max(0).optional(),
});

export async function POST(req: Request) {
  await connection();
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("ข้อมูลไม่ครบหรือไม่ถูกต้อง");
  if (!prisma) return bad("ระบบยังไม่เปิดรับข้อมูล (โหมดพรีวิว)", 503);
  const { website: _h, ...data } = p.data;
  await prisma.review.create({ data: { ...data, approved: false } }); // shown after admin approves
  return ok({ message: "ส่งรีวิวแล้ว จะแสดงบนหน้าเว็บหลังทีมงานตรวจสอบ" });
}
