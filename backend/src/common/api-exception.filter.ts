import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from "@nestjs/common";
import type { Response } from "express";

/** Every error leaves as `{ success:false, error }` — the shape the web client already reads. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    let status = 500, error = "server error";
    if (e instanceof HttpException) {
      status = e.getStatus();
      const r = e.getResponse();
      error = typeof r === "string" ? r : String((r as { message?: unknown }).message ?? e.message);
    } else if (e && typeof e === "object" && (("code" in e && (e as { code: unknown }).code === "P2025") || (e instanceof Error && e.message === "record not found"))) {
      status = 404; error = "ไม่พบข้อมูลนี้ อาจถูกลบไปแล้ว";
    } else if (e && typeof e === "object" && "status" in e && typeof (e as { status: unknown }).status === "number" && (e as { status: number }).status < 500) {
      // errors raised by the body parser (malformed JSON, payload too large)
      status = (e as { status: number }).status;
      error = status === 413 ? "ข้อมูลใหญ่เกินไป" : "ข้อมูลไม่ถูกต้อง";
    } else {
      console.error(e);
    }
    res.status(status).json({ success: false, error });
  }
}
