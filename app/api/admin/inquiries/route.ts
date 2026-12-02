import { z } from "zod";
import { prisma } from "@/lib/db";
import { bad, guard, ok } from "@/lib/http";

export async function GET() {
  const g = await guard(false); if (g) return g;
  return ok({ items: prisma ? await prisma.inquiry.findMany({ orderBy: { createdAt: "desc" } }) : [] });
}
const patch = z.object({ id: z.string(), status: z.enum(["new", "contacted", "done"]) });
export async function PATCH(req: Request) {
  const g = await guard(); if (g) return g;
  const p = patch.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("invalid");
  await prisma!.inquiry.update({ where: { id: p.data.id }, data: { status: p.data.status } });
  return ok();
}
export async function DELETE(req: Request) {
  const g = await guard(); if (g) return g;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return bad("invalid");
  await prisma!.inquiry.delete({ where: { id } });
  return ok();
}
