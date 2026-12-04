// Imports the content cloned from phoemphoon.com (seed/*.json + seed/images) into PostgreSQL (+S3 when configured).
// Usage: npx tsx scripts/seed.ts   (needs DATABASE_URL, SESSION_SECRET; ADMIN_PASSWORD sets the first admin password)
import "dotenv/config";
import { promises as fs } from "node:fs";
import path from "node:path";
import { prisma } from "../src/db/db.js";
import { MIME, putImage } from "../src/common/storage.js";
import { hashPassword } from "../src/common/password.js";

const read = async <T,>(f: string) => JSON.parse(await fs.readFile(path.join("seed", f), "utf8")) as T;

async function main() {
  if (!process.env.DATABASE_URL || !prisma) throw new Error("DATABASE_URL is not set"); // never seed the local file store by accident
  await prisma.setting.upsert({ where: { key: "site" }, create: { key: "site", value: (await read<object>("settings.json")) as never }, update: {} });
  if ((await prisma.review.count()) === 0)
    await prisma.review.createMany({ data: (await read<{ name: string; role: string; rating: number; comment: string }[]>("reviews.json")).map((r) => ({ ...r, approved: true })) });
  if ((await prisma.project.count()) === 0) {
    const ps = await read<{ title: string; category: string; badge: string; location: string; desc: string; area: string; duration: string; status: string | null; images: string[] }[]>("portfolio.json");
    for (const [i, p] of ps.entries()) {
      for (const k of p.images) await putImage(k, await fs.readFile(path.join("seed/images", k)), MIME[k.split(".").pop()!]);
      await prisma.project.create({ data: { ...p, sortOrder: i } });
    }
  }
  if (process.env.ADMIN_PASSWORD && !(await prisma.setting.findUnique({ where: { key: "adminPasswordHash" } })))
    await prisma.setting.create({ data: { key: "adminPasswordHash", value: await hashPassword(process.env.ADMIN_PASSWORD) } });
  console.log("seed done");
}
main().finally(() => prisma?.$disconnect());
