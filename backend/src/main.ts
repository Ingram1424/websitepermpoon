import "reflect-metadata";
import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { ApiExceptionFilter } from "./common/api-exception.filter.js";
import { tooMany } from "./common/http.js";
import { ensureSeeded } from "./db/auto-seed.js";
import type { Request, Response } from "express";

async function bootstrap() {
  await ensureSeeded();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ["error", "warn", "log"] });
  app.disable("x-powered-by");
  app.use((req: Request, res: Response, next: () => void) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    if (req.path.startsWith("/api/admin")) res.setHeader("Cache-Control", "no-store"); // never cache admin data or sessions
    next();
  });
  // Flood / automated-attack guard for visitor traffic. Only requests that carry an X-Forwarded-For (i.e. came through the
  // web app's proxy from a real visitor) are counted; the web app's own server-side calls (e.g. /api/content) are not.
  app.use((req: Request, res: Response, next: () => void) => {
    const visitor = !!req.headers["x-forwarded-for"] && req.path.startsWith("/api/") && req.path !== "/api/content";
    if (visitor && (tooMany(req, "api", 240, 60_000) || (req.path.startsWith("/api/admin") && tooMany(req, "admin-api", 90, 60_000)))) {
      res.status(429).setHeader("Retry-After", "60");
      res.json({ success: false, error: "คำขอมากเกินไป กรุณารอสักครู่แล้วลองใหม่" });
      return;
    }
    next();
  });
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3001);
  const host = process.env.HOST ?? "127.0.0.1"; // containers set HOST=0.0.0.0
  await app.listen(port, host);
  console.log(`API listening on http://${host}:${port}`);
}
bootstrap();
