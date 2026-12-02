import { randomUUID } from "node:crypto";
import { putImage } from "@/lib/storage";
import { bad, guard, ok } from "@/lib/http";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 6 * 1024 * 1024;

export async function POST(req: Request) {
  const g = await guard(); if (g) return g;
  const files = (await req.formData().catch(() => null))?.getAll("files").filter((f): f is File => f instanceof File) ?? [];
  if (!files.length) return bad("ไม่พบไฟล์");
  const keys: string[] = [];
  for (const f of files) {
    const ext = TYPES[f.type];
    if (!ext) return bad("รองรับเฉพาะ JPG / PNG / WebP");
    if (f.size > MAX) return bad("ไฟล์ใหญ่เกิน 6 MB");
    const key = `u-${randomUUID()}.${ext}`;
    await putImage(key, Buffer.from(await f.arrayBuffer()), f.type);
    keys.push(key);
  }
  return ok({ keys });
}
