import { promises as fs } from "node:fs";
import path from "node:path";
import { prisma } from "./db.js";
import { MIME, putImage } from "../common/storage.js";
import { hashPassword } from "../common/password.js";

const readSeed = async <T,>(file: string): Promise<T> =>
  JSON.parse(await fs.readFile(path.join(process.cwd(), "seed", file), "utf8")) as T;

/**
 * One-time idempotent initial seed for a fresh PostgreSQL database.
 * Guarded by Setting("seeded") so admin deletions are never overwritten on later restarts.
 */
export async function ensureSeeded(): Promise<void> {
  if (!process.env.DATABASE_URL || !prisma) return;
  try {
    const already = await prisma.setting.findUnique({ where: { key: "seeded" } });
    if (already) return;

    await prisma.setting.upsert({
      where: { key: "site" },
      create: { key: "site", value: (await readSeed<object>("settings.json")) as never },
      update: {},
    });

    if ((await prisma.review.count()) === 0) {
      const reviews = await readSeed<{ name: string; role: string; rating: number; comment: string }[]>("reviews.json");
      await prisma.review.createMany({ data: reviews.map((r) => ({ ...r, approved: true })) });
    }

    if ((await prisma.project.count()) === 0) {
      const projects = await readSeed<{
        title: string;
        category: string;
        badge: string;
        location: string;
        desc: string;
        area: string;
        duration: string;
        status: string | null;
        images: string[];
      }[]>("portfolio.json");
      for (const [i, p] of projects.entries()) {
        for (const k of p.images) {
          const ext = k.split(".").pop()?.toLowerCase() ?? "jpg";
          await putImage(k, await fs.readFile(path.join(process.cwd(), "seed", "images", k)), MIME[ext] ?? "image/jpeg");
        }
        await prisma.project.create({ data: { ...p, sortOrder: i } });
      }
    }

    if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 8) {
      const existingPw = await prisma.setting.findUnique({ where: { key: "adminPasswordHash" } });
      if (!existingPw) {
        await prisma.setting.create({
          data: { key: "adminPasswordHash", value: await hashPassword(process.env.ADMIN_PASSWORD) },
        });
      }
    }

    await prisma.setting.upsert({
      where: { key: "seeded" },
      create: { key: "seeded", value: true as never },
      update: { value: true as never },
    });
    console.log("Initial PostgreSQL seed completed.");
  } catch (err) {
    console.warn("Initial seed skipped:", err instanceof Error ? err.message : String(err));
  }
}
