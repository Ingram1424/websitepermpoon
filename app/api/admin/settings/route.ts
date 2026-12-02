import { z } from "zod";
import { getHero, getServices, getSite } from "@/lib/data";
import { setSetting } from "@/lib/data";
import { bad, guard, ok } from "@/lib/http";

const site = z.object({
  companyName: z.string().trim().min(1).max(200), tagline: z.string().trim().max(500), phone: z.string().trim().max(40), phone2: z.string().trim().max(40),
  lineId: z.string().trim().max(60), email: z.string().trim().max(120), address: z.string().trim().max(500), workDays: z.string().trim().max(200),
  rateBuild: z.coerce.number().min(0), rateRenovate: z.coerce.number().min(0), rateInterior: z.coerce.number().min(0), rateExtension: z.coerce.number().min(0),
});
const hero = z.object({
  eyebrow: z.string().max(300), lines: z.tuple([z.string().max(120), z.string().max(120), z.string().max(120)]), subtitle: z.string().max(1000),
  stats: z.array(z.object({ label: z.string().max(40), value: z.string().max(40), caption: z.string().max(120) })).length(4),
});
const services = z.array(z.object({ title: z.string().min(1).max(160), desc: z.string().max(600), points: z.array(z.string().max(160)).max(6) })).max(12);

export async function GET() { const g = await guard(false); if (g) return g; return ok({ site: await getSite(), hero: await getHero(), services: await getServices() }); }
export async function PUT(req: Request) {
  const g = await guard(); if (g) return g;
  const b = (await req.json().catch(() => null)) as { site?: unknown; hero?: unknown; services?: unknown } | null;
  if (!b) return bad("invalid");
  if (b.site) { const p = site.safeParse(b.site); if (!p.success) return bad("ข้อมูลติดต่อ/เรทราคาไม่ถูกต้อง"); await setSetting("site", p.data); }
  if (b.hero) { const p = hero.safeParse(b.hero); if (!p.success) return bad("เนื้อหาหน้าแรกไม่ถูกต้อง"); await setSetting("hero", p.data); }
  if (b.services) { const p = services.safeParse(b.services); if (!p.success) return bad("บริการไม่ถูกต้อง"); await setSetting("services", p.data); }
  return ok();
}
