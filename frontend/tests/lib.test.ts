import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { categoryImage, serviceImage, stepImage } from "../lib/photos";
import { areas, estimator, officeMap, steps } from "../lib/content";
import { defaultServices, defaultSite } from "./fixtures";

const publicFile = (url: string) => path.join(process.cwd(), "public", url);

test("every service title maps to its own existing photo", () => {
  const files = defaultServices.map((s, i) => serviceImage(s.title, i));
  for (const f of files) assert.ok(existsSync(publicFile(f)), `${f} missing`);
  assert.equal(new Set(files).size, defaultServices.length, "services share a photo");
});

test("every step maps to an existing photo", () => {
  for (const [i, s] of steps.entries()) assert.ok(existsSync(publicFile(stepImage(s.t, i))));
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
  assert.equal(steps.length, 5);
  assert.equal(areas.length, 2);
  assert.ok(officeMap.lat > 13 && officeMap.lat < 14 && officeMap.lng > 100 && officeMap.lng < 101);
});

test("manifest: installable standalone app with square icons that exist", async () => {
  const { default: manifest } = await import("../app/manifest");
  const m = manifest();
  assert.equal(m.display, "standalone");
  assert.ok(m.icons!.some((i) => i.sizes === "192x192") && m.icons!.some((i) => i.sizes === "512x512"));
  for (const i of m.icons!) assert.ok(existsSync(path.join(process.cwd(), "public", i.src)), i.src);
});
