import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { defaultHero, defaultServices, defaultSite } from "../src/content/defaults.js";
import { checkHash, hashPassword } from "../src/common/password.js";

test("password hashing: correct passes, wrong fails, salts differ", async () => {
  const a = await hashPassword("1234abcd"), b = await hashPassword("1234abcd");
  assert.notEqual(a, b);
  assert.ok(await checkHash("1234abcd", a));
  assert.ok(!(await checkHash("1234abce", a)));
  assert.ok(!(await checkHash("", a)));
});

test("seed data is well-formed", () => {
  const dir = path.join(process.cwd(), "seed");
  const projects = JSON.parse(readFileSync(path.join(dir, "portfolio.json"), "utf8"));
  for (const p of projects) {
    assert.ok(p.title && p.category && p.badge);
    for (const k of p.images) assert.ok(existsSync(path.join(dir, "images", k)), `seed image ${k}`);
  }
  const reviews = JSON.parse(readFileSync(path.join(dir, "reviews.json"), "utf8"));
  for (const r of reviews) assert.ok(r.rating >= 1 && r.rating <= 5 && r.comment);
});

test("local file store: CRUD, ordering, persistence, defaults", async () => {
  const tmp = mkdtempSync(path.join(tmpdir(), "pp-db-"));
  cpSync(path.join(process.cwd(), "seed"), path.join(tmp, "seed"), { recursive: true });
  const prev = process.cwd();
  process.chdir(tmp);
  try {
    const { localDb } = await import("../src/db/localdb.js");
    const seeded = await localDb.project.findMany({ orderBy: [{ sortOrder: "desc" }, { createdAt: "desc" }] });
    assert.ok(seeded.length > 0);
    assert.ok(await localDb.setting.findUnique({ where: { key: "site" } }));

    const maxOrder = Math.max(...seeded.map((x) => (x as { sortOrder: number }).sortOrder));
    const p = await localDb.project.create({ data: { title: "T", category: "build", badge: "b", images: [], sortOrder: maxOrder + 1 } }) as { id: string; location: string; sortOrder: number };
    assert.equal(p.location, "-");
    const top = (await localDb.project.findMany({ orderBy: [{ sortOrder: "desc" }, { createdAt: "desc" }] }))[0] as { id: string };
    assert.equal(top.id, p.id, "newest project sorts first");
    await localDb.project.update({ where: { id: p.id }, data: { title: "T2" } });
    assert.equal(((await localDb.project.findUnique({ where: { id: p.id } })) as { title: string }).title, "T2");
    await localDb.project.delete({ where: { id: p.id } });
    assert.equal(await localDb.project.findUnique({ where: { id: p.id } }), null);
    await assert.rejects(() => localDb.project.update({ where: { id: "missing" }, data: {} }));
    await assert.rejects(() => localDb.project.delete({ where: { id: "missing" } }));

    const r = await localDb.review.create({ data: { name: "n", rating: 5, comment: "c" } }) as { id: string; approved: boolean };
    assert.equal(r.approved, false);
    assert.ok(!(await localDb.review.findMany({ where: { approved: true } }) as { id: string }[]).some((x) => x.id === r.id));
    await localDb.review.update({ where: { id: r.id }, data: { approved: true } });
    assert.ok((await localDb.review.findMany({ where: { approved: true } }) as { id: string }[]).some((x) => x.id === r.id));

    await localDb.setting.upsert({ where: { key: "k" }, create: { key: "k", value: 1 }, update: { value: 1 } });
    await localDb.setting.upsert({ where: { key: "k" }, create: { key: "k", value: 2 }, update: { value: 2 } });
    assert.equal(((await localDb.setting.findUnique({ where: { key: "k" } })) as { value: number }).value, 2);

    const i = await localDb.inquiry.create({ data: { name: "a", phone: "0812345678", service: "s", location: "l" } }) as { id: string; status: string };
    assert.equal(i.status, "new");

    // concurrent writes must not lose data
    const before = (await localDb.review.findMany()).length;
    await Promise.all(Array.from({ length: 20 }, (_, n) => localDb.review.create({ data: { name: "c" + n, rating: 3, comment: "x" } })));
    assert.equal((await localDb.review.findMany()).length, before + 20);

    const file = JSON.parse(readFileSync(path.join(tmp, ".data", "db.json"), "utf8"));
    assert.equal(file.review.length, before + 20, "persisted to disk");
  } finally {
    process.chdir(prev);
  }
});

test("default content is intact", () => {
  assert.equal(defaultHero.stats.length, 4);
  assert.equal(defaultHero.lines.length, 3);
  assert.equal(defaultServices.length, 6);
  assert.match(defaultSite.phone, /^\d{3}-\d{3}-\d{4}$/);
  assert.equal(defaultSite.regNo, "0105569095178");
  for (const k of ["rateBuild", "rateRenovate", "rateInterior", "rateExtension"] as const) assert.ok(defaultSite[k] > 0, k);
});


test("bootstrap admin password: weak values are refused only in production", async () => {
  const { bootstrapPasswordUsable } = await import("../src/auth/auth.js");
  assert.equal(bootstrapPasswordUsable("1234", "development"), true, "dev may use a short password");
  assert.equal(bootstrapPasswordUsable("1234", "production"), false);
  assert.equal(bootstrapPasswordUsable("1234567", "production"), false);
  assert.equal(bootstrapPasswordUsable("12345678", "production"), true);
  assert.equal(bootstrapPasswordUsable(undefined, "development"), false);
  assert.equal(bootstrapPasswordUsable("", "production"), false);
});

test("sniffImage: recognises real image bytes and rejects fakes", async () => {
  const { sniffImage } = await import("../src/common/image-type.js");
  assert.equal(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), "jpg");
  assert.equal(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])), "png");
  assert.equal(sniffImage(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")])), "webp");
  assert.equal(sniffImage(Buffer.from("<?php echo 1; ?>")), null);
  assert.equal(sniffImage(Buffer.from("GIF89a")), null);
  assert.equal(sniffImage(Buffer.alloc(0)), null);
});

test("webReady: big photos are shrunk to 1600px and metadata is dropped", async () => {
  const sharp = (await import("sharp")).default;
  const { webReady } = await import("../src/common/image-type.js");
  const big = await sharp({ create: { width: 3200, height: 2000, channels: 3, background: { r: 10, g: 120, b: 200 } } }).jpeg().withMetadata({ exif: { IFD0: { Copyright: "secret-camera-info" } } }).toBuffer();
  const out = await webReady(big, "jpg");
  const m = await sharp(out).metadata();
  assert.equal(Math.max(m.width!, m.height!), 1600);
  assert.equal(m.exif, undefined, "no EXIF left");
  assert.ok(out.length < big.length);
  const small = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#fff" } }).png().toBuffer();
  assert.equal((await sharp(await webReady(small, "png")).metadata()).width, 300, "small images are not enlarged");
  await assert.rejects(() => webReady(Buffer.from([0xff, 0xd8, 0xff, 0, 0, 0]), "jpg"), /ไม่ใช่รูปภาพ|Corrupt|invalid/i);
});
