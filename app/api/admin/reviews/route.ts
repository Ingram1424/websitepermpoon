import { z } from "zod";
import { prisma } from "@/lib/db";
import { getReviews } from "@/lib/data";
import { bad, guard, ok } from "@/lib/http";

const body = z.object({ name: z.string().trim().min(1).max(120), role: z.string().trim().max(160).default(""), rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().min(1).max(1500), approved: z.boolean().default(true) });

export async function GET() { const g = await guard(false); if (g) return g; return ok({ items: await getReviews(true) }); }
export async function POST(req: Request) {
  const g = await guard(); if (g) return g;
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return bad("invalid");
  await prisma!.review.create({ data: p.data }); return ok();
}
export async function PATCH(req: Request) {
  const g = await guard(); if (g) return g;
  const p = z.object({ id: z.string(), approved: z.boolean() }).safeParse(await req.json().catch(() => null)); if (!p.success) return bad("invalid");
  await prisma!.review.update({ where: { id: p.data.id }, data: { approved: p.data.approved } }); return ok();
}
export async function DELETE(req: Request) {
  const g = await guard(); if (g) return g;
  const id = new URL(req.url).searchParams.get("id"); if (!id) return bad("invalid");
  await prisma!.review.delete({ where: { id } }); return ok();
}
