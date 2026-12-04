import { Body, Controller, Get, HttpCode, Param, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db/db.js";
import { getContent } from "../content/data.js";
import { getImage } from "../common/storage.js";
import { notifyInquiry } from "../common/notify.js";
import { fail, ok, tooMany } from "../common/http.js";

const inquiry = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(6).max(30),
  lineId: z.string().trim().max(60).optional(),
  service: z.string().trim().min(1).max(80),
  location: z.string().trim().min(1).max(200),
  details: z.string().trim().max(2000).optional(),
  website: z.string().max(0).optional(), // honeypot
});

const review = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(160).default(""),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(1500),
  website: z.string().max(0).optional(),
});

@Controller("api")
export class PublicController {
  /** Everything the public page renders (site, hero, services, projects, approved reviews). */
  @Get("content")
  content() { return getContent(); }

  @Post("inquiries")
  @HttpCode(200)
  async createInquiry(@Req() req: Request, @Body() body: unknown) {
    if (tooMany(req, "inquiry")) fail("ส่งบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่", 429);
    const p = inquiry.safeParse(body);
    if (!p.success) fail("ข้อมูลไม่ครบหรือไม่ถูกต้อง");
    if (!prisma) fail("ระบบยังไม่เปิดรับข้อมูล (โหมดพรีวิว)", 503);
    const { website: _h, ...data } = p.data!;
    await prisma!.inquiry.create({ data });
    void notifyInquiry(data); // best effort, after the inquiry is saved; never throws
    return ok();
  }

  @Post("reviews")
  @HttpCode(200)
  async createReview(@Req() req: Request, @Body() body: unknown) {
    if (tooMany(req, "review")) fail("ส่งบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่", 429);
    const p = review.safeParse(body);
    if (!p.success) fail("ข้อมูลไม่ครบหรือไม่ถูกต้อง");
    if (!prisma) fail("ระบบยังไม่เปิดรับข้อมูล (โหมดพรีวิว)", 503);
    const { website: _h, ...data } = p.data!;
    await prisma!.review.create({ data: { ...data, approved: false } }); // shown after admin approves
    return ok({ message: "ส่งรีวิวแล้ว จะแสดงบนหน้าเว็บหลังทีมงานตรวจสอบ" });
  }

  @Get("media/:name")
  async media(@Param("name") name: string, @Res() res: Response) {
    if (!/^[\w.-]+$/.test(name)) return res.status(404).send("not found");
    const img = await getImage(name);
    if (!img) return res.status(404).send("not found");
    res.set({ "content-type": img.contentType, "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" }).send(img.body);
  }
}

@Controller("health")
export class HealthController {
  @Get()
  health() { return "ok"; }
}
