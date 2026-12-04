import { sniffImage, webReady } from "../common/image-type.js";
import { randomUUID } from "node:crypto";
import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Put, Query, UploadedFiles, UseGuards, UseInterceptors } from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { z } from "zod";
import { prisma } from "../db/db.js";
import { getHero, getPageContent, getProjects, getReviews, getServices, getSite, setSetting } from "../content/data.js";
import { deleteImage, putImage } from "../common/storage.js";
import { AdminGuard } from "../auth/admin.guard.js";
import { fail, ok } from "../common/http.js";
import { db } from "../common/require-db.js";

const parse = <T extends z.ZodType>(schema: T, body: unknown, msg = "ข้อมูลไม่ครบ"): z.infer<T> => {
  const p = schema.safeParse(body);
  return p.success ? p.data : fail(msg);
};
const needId = (id?: string) => id || fail("invalid");

// ---------- projects ----------
const focus = z.object({ x: z.coerce.number().min(0).max(100), y: z.coerce.number().min(0).max(100), zoom: z.coerce.number().min(1).max(3) });
const project = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.enum(["build", "renovation", "interior", "extension"]),
  badge: z.string().trim().min(1).max(60),
  location: z.string().trim().max(200).default("-"),
  desc: z.string().trim().max(5000).default(""),
  area: z.string().trim().max(60).default("-"),
  duration: z.string().trim().max(60).default("-"),
  status: z.string().trim().max(120).nullable().optional(),
  images: z.array(z.string().regex(/^[\w.-]+$/)).max(12),
  cover: focus.default({ x: 50, y: 50, zoom: 1 }),
});

@Controller("api/admin/projects")
@UseGuards(AdminGuard)
export class ProjectsController {
  @Get() async list() { return ok({ items: await getProjects() }); }

  @Post() @HttpCode(200)
  async create(@Body() body: unknown) {
    const prisma = db();
    const data = parse(project, body);
    // new work goes on top: list order is sortOrder desc, so give it one more than the current highest
    const [top] = await prisma.project.findMany({ orderBy: { sortOrder: "desc" } });
    await prisma.project.create({ data: { ...data, status: data.status ?? null, sortOrder: (top?.sortOrder ?? -1) + 1 } });
    return ok();
  }

  @Put()
  async update(@Body() body: unknown) {
    const prisma = db();
    const { id, ...data } = parse(project.extend({ id: z.string() }), body);
    const old = await prisma.project.findUnique({ where: { id } });
    await prisma.project.update({ where: { id }, data: { ...data, status: data.status ?? null } });
    for (const k of old?.images ?? []) if (!data.images.includes(k)) await deleteImage(k);
    return ok();
  }

  @Delete()
  async remove(@Query("id") id?: string) {
    const prisma = db();
    const old = await prisma.project.delete({ where: { id: needId(id) } });
    for (const k of old.images) await deleteImage(k);
    return ok();
  }
}

// ---------- reviews ----------
const review = z.object({ name: z.string().trim().min(1).max(120), role: z.string().trim().max(160).default(""), rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().min(1).max(1500), approved: z.boolean().default(true) });

@Controller("api/admin/reviews")
@UseGuards(AdminGuard)
export class ReviewsController {
  @Get() async list() { return ok({ items: await getReviews(true) }); }

  @Post() @HttpCode(200)
  async create(@Body() body: unknown) {
    const prisma = db();
    await prisma.review.create({ data: parse(review, body, "invalid") });
    return ok();
  }

  @Patch()
  async approve(@Body() body: unknown) {
    const prisma = db();
    const p = parse(z.object({ id: z.string(), approved: z.boolean() }), body, "invalid");
    await prisma.review.update({ where: { id: p.id }, data: { approved: p.approved } });
    return ok();
  }

  @Delete()
  async remove(@Query("id") id?: string) {
    const prisma = db();
    await prisma.review.delete({ where: { id: needId(id) } });
    return ok();
  }
}

// ---------- inquiries ----------
@Controller("api/admin/inquiries")
@UseGuards(AdminGuard)
export class InquiriesController {
  @Get() async list() { return ok({ items: prisma ? await prisma.inquiry.findMany({ orderBy: { createdAt: "desc" } }) : [] }); }

  @Patch()
  async setStatus(@Body() body: unknown) {
    const prisma = db();
    const p = parse(z.object({ id: z.string(), status: z.enum(["new", "contacted", "done"]) }), body, "invalid");
    await prisma.inquiry.update({ where: { id: p.id }, data: { status: p.status } });
    return ok();
  }

  @Delete()
  async remove(@Query("id") id?: string) {
    const prisma = db();
    await prisma.inquiry.delete({ where: { id: needId(id) } });
    return ok();
  }
}

// ---------- settings (site / hero / services / page content) ----------
const site = z.object({
  companyName: z.string().trim().min(1).max(200), tagline: z.string().trim().max(500), phone: z.string().trim().max(40), phone2: z.string().trim().max(40),
  lineId: z.string().trim().max(60), email: z.string().trim().max(120), address: z.string().trim().max(500), workDays: z.string().trim().max(200),
  regNo: z.string().trim().max(60).default(""), license: z.string().trim().max(120).default(""),
  rateBuild: z.coerce.number().min(0), rateRenovate: z.coerce.number().min(0), rateInterior: z.coerce.number().min(0), rateExtension: z.coerce.number().min(0),
});
const hero = z.object({
  eyebrow: z.string().max(300), lines: z.tuple([z.string().max(120), z.string().max(120), z.string().max(120)]), subtitle: z.string().max(1000),
  stats: z.array(z.object({ label: z.string().max(40), value: z.string().max(40), caption: z.string().max(120) })).length(4),
});
const lat = z.coerce.number().min(-90).max(90), lng = z.coerce.number().min(-180).max(180);
const content = z.object({
  about: z.object({ established: z.string().max(40), title: z.string().min(1).max(200), body: z.array(z.string().min(1).max(1500)).max(8), vision: z.string().max(500), mission: z.string().max(500) }),
  steps: z.array(z.object({ t: z.string().min(1).max(80), d: z.string().max(300) })).min(1).max(8),
  guarantees: z.array(z.object({ t: z.string().min(1).max(80), d: z.string().max(300) })).max(12),
  faqs: z.array(z.object({ q: z.string().min(1).max(300), a: z.string().min(1).max(2000) })).max(30),
  areas: z.array(z.object({ title: z.string().min(1).max(200), tag: z.string().max(60), places: z.array(z.string().min(1).max(80)).max(60) })).max(6),
  officeMap: z.object({ lat, lng }),
  heroBullets: z.array(z.string().min(1).max(120)).max(6),
  topBar: z.array(z.string().min(1).max(160)).max(4),
});
const services = z.array(z.object({
  title: z.string().trim().min(1).max(160), desc: z.string().max(600), points: z.array(z.string().max(160)).max(6),
  image: z.string().regex(/^u-[0-9a-f-]{36}\.(jpg|png|webp)$/).optional().or(z.literal("")), // only keys our own upload endpoint issued
  focus: focus.optional(),
})).min(1).max(12);

@Controller("api/admin/settings")
@UseGuards(AdminGuard)
export class SettingsController {
  @Get() async get() { return ok({ site: await getSite(), hero: await getHero(), services: await getServices(), content: await getPageContent() }); }

  @Put()
  async put(@Body() body: unknown) {
    db();
    const b = body as { site?: unknown; hero?: unknown; services?: unknown; content?: unknown } | undefined;
    if (!b || typeof b !== "object") fail("invalid");
    if (b!.site) await setSetting("site", parse(site, b!.site, "ข้อมูลติดต่อ/เรทราคาไม่ถูกต้อง"));
    if (b!.hero) await setSetting("hero", parse(hero, b!.hero, "เนื้อหาหน้าแรกไม่ถูกต้อง"));
    if (b!.services) {
      const next = parse(services, b!.services, "บริการไม่ถูกต้อง");
      const old = await getServices();
      await setSetting("services", next.map((x) => ({ title: x.title, desc: x.desc, points: x.points, ...(x.image ? { image: x.image } : {}), ...(x.focus ? { focus: x.focus } : {}) })));
      const keep = new Set(next.map((x) => x.image).filter(Boolean));
      for (const x of old) if (x.image && !keep.has(x.image)) await deleteImage(x.image); // photo replaced or service removed: drop the file
    }
    if (b!.content) await setSetting("content", parse(content, b!.content, "เนื้อหาเว็บไซต์ไม่ถูกต้อง"));
    return ok();
  }
}

// ---------- uploads ----------
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 6 * 1024 * 1024;

@Controller("api/admin/upload")
@UseGuards(AdminGuard)
export class UploadController {
  // multer's own cap is a little above MAX so an oversized image gets the same friendly 400 as before
  @Post() @HttpCode(200)
  @UseInterceptors(FilesInterceptor("files", 12, { limits: { fileSize: MAX + 2 * 1024 * 1024 } }))
  async upload(@UploadedFiles() files: Express.Multer.File[] = []) {
    db();
    if (!files.length) fail("ไม่พบไฟล์");
    const keys: string[] = [];
    for (const f of files) {
      const ext = TYPES[f.mimetype];
      if (!ext) fail("รองรับเฉพาะ JPG / PNG / WebP");
      if (f.size > MAX) fail("ไฟล์ใหญ่เกิน 6 MB");
      const real = sniffImage(f.buffer);
      if (!real || real !== ext) fail("ไฟล์ไม่ใช่รูปภาพที่ถูกต้อง"); // content must match the declared type
      const key = `u-${randomUUID()}.${ext}`;
      await putImage(key, await webReady(f.buffer, real!), f.mimetype);
      keys.push(key);
    }
    return ok({ keys });
  }
}
