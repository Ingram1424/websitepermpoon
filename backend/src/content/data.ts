import { promises as fs } from "node:fs";
import path from "node:path";
import { prisma } from "../db/db.js";
import { defaultContent, defaultHero, defaultServices, defaultSite, NO_FOCUS, type Content, type Focus, type Hero, type Service, type Site } from "./defaults.js";

export const previewMode = !prisma;
const seed = async <T,>(f: string): Promise<T> =>
  JSON.parse(await fs.readFile(path.join(process.cwd(), "seed", f), "utf8"));

export type ProjectDTO = { id: string; title: string; category: string; badge: string; location: string; desc: string; area: string; duration: string; status: string | null; images: string[]; cover: Focus };
export type ReviewDTO = { id: string; name: string; role: string; rating: number; comment: string; approved: boolean };

export async function getSetting<T>(key: string): Promise<T | null> {
  if (!prisma) return null;
  const r = await prisma.setting.findUnique({ where: { key } });
  return (r?.value as T) ?? null;
}
export async function setSetting(key: string, value: unknown) {
  if (!prisma) throw new Error("no database");
  await prisma.setting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
}

export async function getSite(): Promise<Site> {
  const stored = prisma ? await getSetting<Partial<Site>>("site") : await seed<Partial<Site>>("settings.json");
  return { ...defaultSite, ...stored };
}
export async function getHero(): Promise<Hero> { return { ...defaultHero, ...(await getSetting<Partial<Hero>>("hero")) }; }
export async function getPageContent(): Promise<Content> { return { ...defaultContent, ...(await getSetting<Partial<Content>>("content")) }; }
export async function getServices(): Promise<Service[]> { return (await getSetting<Service[]>("services")) ?? defaultServices; }

export async function getProjects(): Promise<ProjectDTO[]> {
  if (!prisma) {
    return (await seed<(Omit<ProjectDTO, "id" | "cover"> & { cover?: Focus })[]>("portfolio.json")).map((p, i) => ({ id: `seed-${i}`, ...p, cover: p.cover ?? NO_FOCUS })).reverse();
  }
  const rows = await prisma.project.findMany({ orderBy: [{ sortOrder: "desc" }, { createdAt: "desc" }] });
  return rows.map(({ createdAt: _c, sortOrder: _s, cover, ...p }) => ({ ...p, cover: (cover ?? NO_FOCUS) as Focus }));
}

export async function getReviews(all = false): Promise<ReviewDTO[]> {
  if (!prisma) return (await seed<Omit<ReviewDTO, "id" | "approved">[]>("reviews.json")).map((r, i) => ({ id: `seed-${i}`, approved: true, ...r }));
  const rows = await prisma.review.findMany({ where: all ? {} : { approved: true }, orderBy: { createdAt: "desc" } });
  return rows.map(({ createdAt: _c, ...r }) => r);
}

/** Everything the public page needs, in one round trip. */
export async function getContent() {
  const [site, hero, services, content, projects, reviews] = await Promise.all([getSite(), getHero(), getServices(), getPageContent(), getProjects(), getReviews()]);
  return { site, hero, services, content, projects, reviews, preview: previewMode };
}
