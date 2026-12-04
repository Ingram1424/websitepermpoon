import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../db/db.js";
import { clearFails, changePassword, endSession, isAdmin, recordFail, revokeSessions, startSession, throttled, verifyPassword } from "./auth.js";
import { AdminGuard } from "./admin.guard.js";
import { clientIp, fail, ok, tooMany } from "../common/http.js";
import { notifySecurity } from "../common/notify.js";
import { confirmRecovery, requestRecovery } from "./recovery.js";
import { db } from "../common/require-db.js";

const recoverBody = z.object({ token: z.string().min(20).max(100), next: z.string().min(12).max(100) });
const passwordBody = z.object({ current: z.string(), next: z.string().min(12).max(100) });

@Controller("api/admin")
export class AuthController {
  /** Lets the web app render the login screen or the dashboard; never fails. */
  @Get("session")
  async session(@Req() req: Request) { return ok({ authed: await isAdmin(req), preview: !prisma }); }

  @Post("login")
  @HttpCode(200)
  async login(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() body: unknown) {
    const ip = clientIp(req);
    if (throttled(ip)) fail("ลองผิดหลายครั้ง กรุณารอ 15 นาที", 429);
    const password = (body as { password?: unknown } | undefined)?.password;
    if (typeof password !== "string" || !password || password.length > 200) { recordFail(ip); fail("รหัสผ่านไม่ถูกต้อง", 401); }
    recordFail(ip); // count the attempt before the slow hash so parallel bursts cannot all slip past the limit
    if (!(await verifyPassword(password as string))) {
      if (throttled(ip)) void notifySecurity(`มีการลองรหัสแอดมินผิดหลายครั้ง จึงล็อกที่อยู่ ${ip} ไว้ 15 นาที`);
      fail("รหัสผ่านไม่ถูกต้อง", 401);
    }
    clearFails(ip);
    startSession(res);
    void notifySecurity(`มีการเข้าสู่ระบบหลังบ้านสำเร็จ (ที่อยู่ ${ip}) ถ้าไม่ใช่คุณ ให้เปลี่ยนรหัสผ่านทันที`);
    return ok();
  }

  /** "Forgot password": always answers the same way, whether or not an e-mail was actually sent. */
  @Post("recover/request")
  @HttpCode(200)
  async recoverRequest(@Req() req: Request) {
    db();
    if (tooMany(req, "recover-req", 3, 60 * 60_000)) fail("ขอบ่อยเกินไป กรุณาลองใหม่ภายหลัง", 429);
    await requestRecovery();
    return ok({ message: "ถ้าระบบตั้งค่าอีเมลกู้รหัสไว้ จะส่งลิงก์ตั้งรหัสผ่านใหม่ไปให้ (ใช้ได้ 15 นาที)" });
  }

  @Post("recover/confirm")
  @HttpCode(200)
  async recoverConfirm(@Req() req: Request, @Body() body: unknown) {
    db();
    if (tooMany(req, "recover-confirm", 10, 15 * 60_000)) fail("ลองผิดหลายครั้ง กรุณารอสักครู่", 429);
    const p = recoverBody.safeParse(body);
    if (!p.success) fail("ข้อมูลไม่ถูกต้อง (รหัสผ่านใหม่ต้องยาวอย่างน้อย 12 ตัว)");
    if (!(await confirmRecovery(p.data!.token, p.data!.next))) fail("ลิงก์ไม่ถูกต้องหรือหมดอายุแล้ว", 400);
    void notifySecurity("รหัสผ่านหลังบ้านถูกตั้งใหม่ผ่านอีเมลกู้รหัส ถ้าไม่ใช่คุณ ให้ติดต่อผู้ดูแลทันที");
    return ok();
  }

  @Post("logout")
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) { await endSession(req, res); return ok(); }

  @Post("password")
  @HttpCode(200)
  @UseGuards(AdminGuard)
  async password(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    db();
    const p = passwordBody.safeParse(body);
    if (!p.success) fail("รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร");
    if (!(await verifyPassword(p.data!.current))) fail("รหัสผ่านปัจจุบันไม่ถูกต้อง", 401);
    await changePassword(p.data!.next);
    await revokeSessions(-1); // a stolen cookie must not outlive the old password; the current admin gets a fresh session below
    startSession(res);
    return ok();
  }
}
