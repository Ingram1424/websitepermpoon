import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { categoryImage, serviceImage, stepImage } from "../lib/photos";
import { estimator } from "../lib/content";
import { defaultContent } from "./fixtures";
import { isAiBot, isScannerPath } from "../lib/bots";
import { defaultServices, defaultSite } from "./fixtures";

const publicFile = (url: string) => path.join(process.cwd(), "public", url);

test("every service title maps to its own existing photo", () => {
  const files = defaultServices.map((s, i) => serviceImage(s.title, i));
  for (const f of files) assert.ok(existsSync(publicFile(f)), `${f} missing`);
  assert.equal(new Set(files).size, defaultServices.length, "services share a photo");
});

test("every step maps to an existing photo", () => {
  for (const [i, s] of defaultContent.steps.entries()) assert.ok(existsSync(publicFile(stepImage(s.t, i))));
});

test("category covers exist; unknown category has none", () => {
  for (const k of ["build", "renovation", "interior", "extension"]) assert.ok(existsSync(publicFile(categoryImage(k)!)));
  assert.equal(categoryImage("nope"), null);
});

test("renamed/unknown service titles still get a photo (fallback by index)", () => {
  assert.ok(existsSync(publicFile(serviceImage("ชื่อใหม่ที่ไม่ตรงคำค้น", 2))));
});

test("estimator timeline brackets", () => {
  assert.equal(estimator.timeline(50), "3 - 6 สัปดาห์");
  assert.equal(estimator.timeline(150), "2 - 4 เดือน");
  assert.equal(estimator.timeline(300), "5 - 7 เดือน");
  assert.equal(estimator.timeline(301), "8 - 12 เดือน");
});

test("estimator rate keys exist in site settings and tiers are sane", () => {
  for (const t of estimator.types) assert.ok(typeof defaultSite[t.rateKey] === "number" && defaultSite[t.rateKey] > 0, t.key);
  assert.ok(estimator.tiers.every((t) => t.mult > 0));
  assert.equal(Math.round(defaultSite.rateBuild * estimator.tiers[0].mult) * 150, 2175000);
});

test("page copy is intact", () => {
  assert.equal(defaultContent.steps.length, 5);
  assert.equal(defaultContent.areas.length, 2);
  const officeMap = defaultContent.officeMap;
  assert.ok(officeMap.lat > 13 && officeMap.lat < 14 && officeMap.lng > 100 && officeMap.lng < 101);
});

test("manifest: installable standalone app with square icons that exist", async () => {
  const { default: manifest } = await import("../app/manifest");
  const m = manifest();
  assert.equal(m.display, "standalone");
  assert.ok(m.icons!.some((i) => i.sizes === "192x192") && m.icons!.some((i) => i.sizes === "512x512"));
  for (const i of m.icons!) assert.ok(existsSync(path.join(process.cwd(), "public", i.src)), i.src);
});

test("bots: AI crawlers are recognised, ordinary browsers and search engines are not", () => {
  for (const ua of ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)", "ClaudeBot/1.0", "Mozilla/5.0 (compatible; PerplexityBot/1.0)", "CCBot/2.0 (https://commoncrawl.org/faq/)", "Bytespider; spider-feedback@bytedance.com", "anthropic-ai"]) assert.equal(isAiBot(ua), true, ua);
  for (const ua of ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0 Safari/537.36", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 (compatible; bingbot/2.0)", "node", ""]) assert.equal(isAiBot(ua), false, ua);
  assert.equal(isAiBot(null), false);
});

test("bots: scanner paths are recognised, real site paths are not", () => {
  for (const p of ["/.env", "/.git/config", "/wp-login.php", "/wp-admin/setup.php", "/phpmyadmin/", "/xmlrpc.php", "/backup.sql", "/site.zip", "/cgi-bin/test", "/actuator/env", "/a/../../etc/passwd", "/config.json"]) assert.equal(isScannerPath(p), true, p);
  for (const p of ["/", "/projects", "/contact", "/admin", "/health", "/robots.txt", "/sitemap.xml", "/photos/hero.jpg", "/photos/card/service1_construction.jpg", "/media/u-123.png", "/api/content", "/manifest.webmanifest"]) assert.equal(isScannerPath(p), false, p);
});

test("proxy crossSite: allows same-origin and devtunnel forwarded requests, rejects cross-site", async () => {
  const { crossSite } = await import("../lib/backend");
  const req = (h: Record<string, string>) => new Request("http://127.0.0.1:30433/api/admin/login", { method: "POST", headers: h });
  assert.equal(crossSite(req({ origin: "http://127.0.0.1:30433", host: "127.0.0.1:30433" })), false);
  assert.equal(crossSite(req({ origin: "https://cjtsh0k9-30433.asse.devtunnels.ms", "x-forwarded-host": "cjtsh0k9-30433.asse.devtunnels.ms, 127.0.0.1:30433", host: "127.0.0.1:30433" })), false);
  assert.equal(crossSite(req({ origin: "https://cjtsh0k9-30433.asse.devtunnels.ms", host: "localhost:30433" })), false);
  assert.equal(crossSite(req({ origin: "http://localhost:30433", "x-forwarded-host": "cjtsh0k9-30433.asse.devtunnels.ms", host: "localhost:30433", "sec-fetch-site": "same-origin" })), false);
  assert.equal(crossSite(req({ origin: "https://evil.example", host: "127.0.0.1:30433" })), true);
  assert.equal(crossSite(req({ origin: "https://cjtsh0k9-30433.asse.devtunnels.ms", host: "127.0.0.1:30433", "sec-fetch-site": "cross-site" })), true);
});

test("LINE QR asset exists and lineHref returns the official QR add-friend URL", async () => {
  const { LINE_QR_URL, lineHref } = await import("../lib/contact");
  assert.ok(existsSync(publicFile("line-qr.png")), "public/line-qr.png missing");
  assert.equal(lineHref("@permpoon"), LINE_QR_URL);
  assert.equal(LINE_QR_URL, "https://line.me/ti/p/LfMx5xVkK3");
});
