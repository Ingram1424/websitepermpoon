import { z } from "zod";
import { prisma } from "@/lib/db";
import { getProjects } from "@/lib/data";
import { deleteImage } from "@/lib/storage";
import { bad, guard, ok } from "@/lib/http";

const body = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.enum(["build", "renovation", "interior", "extension"]),
  badge: z.string().trim().min(1).max(60),
  location: z.string().trim().max(200).default("-"),
  desc: z.string().trim().max(5000).default(""),
  area: z.string().trim().max(60).default("-"),
  duration: z.string().trim().max(60).default("-"),
  status: z.string().trim().max(120).nullable().optional(),
  images: z.array(z.string().regex(/^[\w.-]+$/)).max(12),
});

export async function GET() { const g = await guard(false); if (g) return g; return ok({ items: await getProjects() }); }
export async function POST(req: Request) {
  const g = await guard(); if (g) return g;
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return bad("ข้อมูลไม่ครบ");
  await prisma!.project.create({ data: { ...p.data, status: p.data.status ?? null } }); return ok();
}
export async function PUT(req: Request) {
  const g = await guard(); if (g) return g;
  const p = body.extend({ id: z.string() }).safeParse(await req.json().catch(() => null)); if (!p.success) return bad("ข้อมูลไม่ครบ");
  const { id, ...data } = p.data;
  const old = await prisma!.project.findUnique({ where: { id } });
  await prisma!.project.update({ where: { id }, data: { ...data, status: data.status ?? null } });
  for (const k of old?.images ?? []) if (!data.images.includes(k)) await deleteImage(k);
  return ok();
}
export async function DELETE(req: Request) {
  const g = await guard(); if (g) return g;
  const id = new URL(req.url).searchParams.get("id"); if (!id) return bad("invalid");
  const old = await prisma!.project.delete({ where: { id } });
  for (const k of old.images) await deleteImage(k);
  return ok();
}
