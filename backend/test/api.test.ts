/* eslint-disable @typescript-eslint/no-explicit-any */
// API checks against a RUNNING backend (npm run dev). Skipped when the server is not reachable.
import { before, test, type TestContext } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:30420";
const PASSWORD = process.env.ADMIN_PASSWORD ?? "1234";
let up = false;
let cookie = "";

before(async () => { up = await fetch(BASE + "/health").then((r) => r.ok).catch(() => false); });

const RUN_IP = "198.51.100." + (Math.floor(Math.random() * 200) + 20);
const call = async (method: string, url: string, body?: unknown, auth = true) => {
  const res = await fetch(BASE + url, { method, headers: { "content-type": "application/json", "x-forwarded-for": RUN_IP, ...(auth && cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
  const set = res.headers.get("set-cookie");
  if (set && /pp_admin=/.test(set) && !/Max-Age=0|expires=Thu, 01 Jan 1970/i.test(set)) cookie = set.split(";")[0];
  return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, any> };
};
// the backend has no HTML page: what the public site would show is what /api/content returns
const home = () => fetch(BASE + "/api/content").then((r) => r.text());
const skip = (name: string, fn: (t: TestContext) => Promise<void>) => test(name, async (t) => { if (!up) return t.skip("server not running"); await fn(t); });


skip("admin API needs login; wrong password rejected", async () => {
  assert.equal((await call("GET", "/api/admin/projects", undefined, false)).status, 401);
  assert.equal((await call("POST", "/api/admin/login", { password: "definitely-wrong" }, false)).status, 401);
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
});

skip("project: create -> in public content -> update -> delete", async () => {
  const title = "TEST-" + Date.now();
  const body = { title, category: "build", badge: "T", location: "-", desc: "", area: "-", duration: "-", status: null, images: [] };
  assert.equal((await call("POST", "/api/admin/projects", body)).status, 200);
  assert.ok((await home()).includes(title));
  const items = (await call("GET", "/api/admin/projects")).json.items;
  assert.equal(items[0].title, title, "new project is listed first");
  const id = items.find((p: any) => p.title === title).id;
  assert.equal((await call("PUT", "/api/admin/projects", { ...body, id, title: title + "-v2" })).status, 200);
  assert.ok((await home()).includes(title + "-v2"));
  assert.equal((await call("DELETE", `/api/admin/projects?id=${id}`)).status, 200);
  assert.ok(!(await home()).includes(title));
  assert.equal((await call("POST", "/api/admin/projects", { title: "" })).status, 400);
});

skip("inquiry: validated, honeypot blocked, visible and manageable in admin", async () => {
  const name = "TEST-" + Date.now();
  assert.equal((await call("POST", "/api/inquiries", { name: "", phone: "1" }, false)).status, 400);
  assert.equal((await call("POST", "/api/inquiries", { name: "a", phone: "0812345678", service: "a", location: "a", website: "spam" }, false)).status, 400);
  assert.equal((await call("POST", "/api/inquiries", { name, phone: "0812345678", service: "ต่อเติม", location: "นนทบุรี" }, false)).status, 200);
  const id = (await call("GET", "/api/admin/inquiries")).json.items.find((i: any) => i.name === name).id;
  assert.equal((await call("PATCH", "/api/admin/inquiries", { id, status: "contacted" })).status, 200);
  assert.equal((await call("DELETE", `/api/admin/inquiries?id=${id}`)).status, 200);
});

skip("review: hidden until approved, then shown, then deleted", async () => {
  const comment = "TEST-" + Date.now();
  assert.equal((await call("POST", "/api/reviews", { name: "t", role: "x", rating: "4", comment }, false)).status, 200);
  assert.ok(!(await home()).includes(comment));
  const id = (await call("GET", "/api/admin/reviews")).json.items.find((r: any) => r.comment === comment).id;
  assert.equal((await call("PATCH", "/api/admin/reviews", { id, approved: true })).status, 200);
  assert.ok((await home()).includes(comment));
  assert.equal((await call("DELETE", `/api/admin/reviews?id=${id}`)).status, 200);
  assert.ok(!(await home()).includes(comment));
  assert.equal((await call("POST", "/api/reviews", { name: "t", rating: 9, comment: "x" }, false)).status, 400);
});

skip("settings: validation rejects bad rates; unchanged settings round-trip", async () => {
  const cur = (await call("GET", "/api/admin/settings")).json;
  assert.equal((await call("PUT", "/api/admin/settings", { site: { ...cur.site, rateBuild: -5 } })).status, 400);
  assert.equal((await call("PUT", "/api/admin/settings", { site: cur.site, hero: cur.hero, services: cur.services })).status, 200);
});

skip("upload: auth required, image types only", async () => {
  const fd = (type: string) => { const f = new FormData(); f.append("files", new Blob([new Uint8Array([1, 2, 3])], { type }), "x"); return f; };
  assert.equal((await fetch(BASE + "/api/admin/upload", { method: "POST", body: fd("image/png") })).status, 401);
  assert.equal((await fetch(BASE + "/api/admin/upload", { method: "POST", headers: { cookie }, body: fd("text/plain") })).status, 400);
  assert.equal((await fetch(BASE + "/api/admin/upload", { method: "POST", headers: { cookie }, body: fd("image/png") })).status, 400, "declared as PNG but the bytes are not an image");
});

skip("login throttle: repeated wrong passwords from one address get 429 (other addresses unaffected)", async () => {
  const attempt = (ip: string, password: string) => fetch(BASE + "/api/admin/login", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify({ password }) });
  const r = (n: number) => Math.floor(Math.random() * n);
  const ip = `10.${r(256)}.${r(256)}.${r(254) + 1}`; // wide random range: the server remembers failures for 15 min, so reruns must not collide
  const codes: number[] = [];
  for (let i = 0; i < 6; i++) codes.push((await attempt(ip, "wrong" + i)).status);
  assert.deepEqual(codes.slice(0, 5), [401, 401, 401, 401, 401]);
  assert.equal(codes[5], 429);
  assert.equal((await attempt(ip, PASSWORD)).status, 429, "blocked even with the right password");
});

skip("password change: needs current password and a long enough new one", async () => {
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  assert.equal((await call("POST", "/api/admin/password", { current: "wrong-current", next: "longenough123" })).status, 401);
  assert.equal((await call("POST", "/api/admin/password", { current: PASSWORD, next: "short" })).status, 400);
  assert.equal((await call("POST", "/api/admin/password", {}, false)).status, 401);
});

skip("malformed / oversized input is rejected cleanly (4xx, never 500)", async () => {
  for (const url of ["/api/inquiries", "/api/reviews"]) {
    const r = await fetch(BASE + url, { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
    assert.equal(r.status, 400, url);
  }
  const big = await call("POST", "/api/inquiries", { name: "a".repeat(5000), phone: "0812345678", service: "s", location: "l" }, false);
  assert.equal(big.status, 400);
  const f = new FormData(); f.append("files", new Blob([new Uint8Array(6 * 1024 * 1024 + 10)], { type: "image/png" }), "big.png");
  assert.equal((await fetch(BASE + "/api/admin/upload", { method: "POST", headers: { cookie }, body: f })).status, 400, "file over 6 MB");
});


skip("every star value 1-5 is accepted by the public review form API", async () => {
  for (const rating of [1, 2, 3, 4, 5]) {
    const comment = `TEST-star${rating}-${Date.now()}`;
    assert.equal((await call("POST", "/api/reviews", { name: "t", role: "x", rating: String(rating), comment }, false)).status, 200, "rating " + rating);
    const id = (await call("GET", "/api/admin/reviews")).json.items.find((r: any) => r.comment === comment).id;
    await call("DELETE", `/api/admin/reviews?id=${id}`);
  }
});

skip("public forms are rate limited per address", async () => {
  const ip = "192.0.2." + (Math.floor(Math.random() * 200) + 20);
  const post = () => fetch(BASE + "/api/inquiries", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify({ name: "", phone: "1" }) }).then((r) => r.status);
  const codes: number[] = [];
  for (let i = 0; i < 10; i++) codes.push(await post());
  assert.ok(codes.slice(0, 8).every((c) => c === 400), "first 8 are validated normally");
  assert.equal(codes[9], 429);
});

skip("a visitor spoofing X-Forwarded-For cannot dodge the form limit (right-most hop is the key)", async () => {
  const real = "203.0.113." + (Math.floor(Math.random() * 200) + 20);
  const codes: number[] = [];
  for (let i = 0; i < 10; i++)
    codes.push(await fetch(BASE + "/api/inquiries", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.9.${i}.${i}, ${real}` }, body: JSON.stringify({ name: "", phone: "1" }) }).then((r) => r.status));
  assert.equal(codes[9], 429, "a different fake leading address on each request must not reset the counter");
});

skip("anonymous logout does not sign the admin out", async () => {
  assert.equal((await call("GET", "/api/admin/projects")).status, 200, "admin is logged in");
  await call("POST", "/api/admin/logout", undefined, false); // no cookie: must only clear that caller's cookie
  assert.equal((await call("GET", "/api/admin/projects")).status, 200, "admin session survives");
});

skip("deleting a record that does not exist is a 404, not a 500", async () => {
  const r = await call("DELETE", "/api/admin/projects?id=does-not-exist");
  assert.equal(r.status, 404);
  assert.equal(r.json.success, false);
});

skip("logout ends the session", async () => {
  await call("POST", "/api/admin/logout");
  const r = await fetch(BASE + "/api/admin/projects", { headers: { cookie } });
  assert.equal(r.status, 401);
});

skip("password recovery: one-time e-mailed link (file outbox in dev), wrong/reused tokens refused, restores the password afterwards", async (t) => {
  const { readdirSync, readFileSync, rmSync } = await import("node:fs");
  const dir = (process.env.DATA_DIR || ".data") + "/outbox";
  const files = () => { try { return readdirSync(dir).sort(); } catch { return [] as string[]; } };
  const ip = `10.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 254) + 1}`;
  const post = (url: string, body: unknown) => fetch(BASE + url, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) });
  const before = files();
  const r = await post("/api/admin/recover/request", {});
  assert.equal(r.status, 200);
  const j = (await r.json()) as { success: boolean; message: string };
  assert.ok(j.success && j.message, "always the same generic answer");
  await new Promise((res) => setTimeout(res, 400));
  const fresh = files().filter((f) => !before.includes(f));
  if (!fresh.length) return t.skip("no recovery e-mail written (RECOVERY_EMAIL not configured or SMTP mode)");
  const body = readFileSync(`${dir}/${fresh[fresh.length - 1]}`, "utf8");
  rmSync(`${dir}/${fresh[fresh.length - 1]}`);
  assert.match(body, /^To: .+@.+/m, "addressed to the configured recovery address only");
  const token = body.match(/[?&]reset=([\w-]+)/)?.[1];
  assert.ok(token && token.length >= 40, "link carries a long random token");
  assert.equal((await post("/api/admin/recover/confirm", { token: "x".repeat(43), next: "a-very-long-new-password-1" })).status, 400, "wrong token");
  assert.equal((await post("/api/admin/recover/confirm", { token, next: "short" })).status, 400, "weak new password");
  const TEMP = "Temp-recovery-password-" + Date.now();
  try {
    assert.equal((await post("/api/admin/recover/confirm", { token, next: TEMP })).status, 200, "valid token sets the new password");
    assert.equal((await post("/api/admin/recover/confirm", { token, next: TEMP + "x" })).status, 400, "token is single use");
    assert.equal((await post("/api/admin/login", { password: PASSWORD })).status, 401, "old password no longer works");
    assert.equal((await post("/api/admin/login", { password: TEMP })).status, 200, "new password works");
  } finally {
    cookie = "";
    await call("POST", "/api/admin/login", { password: TEMP });
    await call("POST", "/api/admin/password", { current: TEMP, next: PASSWORD }); // put the real password back
  }
  assert.equal((await post("/api/admin/login", { password: PASSWORD })).status, 200, "original password restored");
});

skip("upload: a big photo is stored shrunk, shown by the site through the project, and removed with the project", async () => {
  const sharp = (await import("sharp")).default;
  const raw = await sharp({ create: { width: 3000, height: 1800, channels: 3, background: { r: 30, g: 90, b: 160 } } }).jpeg({ quality: 95 }).toBuffer();
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  const f = new FormData(); f.append("files", new Blob([new Uint8Array(raw)], { type: "image/jpeg" }), "big.jpg");
  const up = await fetch(BASE + "/api/admin/upload", { method: "POST", headers: { cookie }, body: f });
  assert.equal(up.status, 200);
  const key = ((await up.json()) as { keys: string[] }).keys[0];
  const title = "TEST-IMG-" + Date.now();
  assert.equal((await call("POST", "/api/admin/projects", { title, category: "build", badge: "T", location: "-", desc: "", area: "-", duration: "-", status: null, images: [key] })).status, 200);
  try {
    const served = Buffer.from(await (await fetch(BASE + "/api/media/" + key)).arrayBuffer());
    const m = await sharp(served).metadata();
    assert.ok(Math.max(m.width!, m.height!) <= 1600, "stored at most 1600px");
    assert.ok(((await call("GET", "/api/content", undefined, false)).json.projects as any[]).some((p) => p.title === title && p.images.includes(key)), "public content carries the uploaded image");
  } finally {
    const id = ((await call("GET", "/api/admin/projects")).json.items as any[]).find((p) => p.title === title).id;
    await call("DELETE", `/api/admin/projects?id=${id}`);
  }
  assert.equal((await fetch(BASE + "/api/media/" + key)).status, 404, "file removed with the project");
});

skip("page content (about / steps / faq / areas / map / top bar) is stored in the database, validated, and served in /api/content", async () => {
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  const orig = (await call("GET", "/api/admin/settings")).json.content;
  assert.ok(orig && orig.about && orig.faqs.length > 0 && orig.steps.length > 0, "defaults are served until the admin saves their own");
  const mark = "TEST-CONTENT-" + Date.now();
  try {
    const next = { ...orig, about: { ...orig.about, title: mark }, faqs: [{ q: mark + "?", a: "ตอบ" }, ...orig.faqs], topBar: [mark], officeMap: { lat: 13.7, lng: 100.5 } };
    assert.equal((await call("PUT", "/api/admin/settings", { content: next })).status, 200);
    const pub = (await call("GET", "/api/content", undefined, false)).json.content;
    assert.equal(pub.about.title, mark); assert.equal(pub.faqs[0].q, mark + "?"); assert.deepEqual(pub.topBar, [mark]); assert.equal(pub.officeMap.lat, 13.7);
    assert.equal((await call("PUT", "/api/admin/settings", { content: { ...orig, steps: [] } })).status, 400, "at least one step");
    assert.equal((await call("PUT", "/api/admin/settings", { content: { ...orig, officeMap: { lat: 999, lng: 0 } } })).status, 400, "latitude out of range");
    assert.equal((await call("PUT", "/api/admin/settings", { content: { ...orig, faqs: [{ q: "", a: "x" }] } })).status, 400, "empty question");
    assert.equal((await call("PUT", "/api/admin/settings", { content: next }, false)).status, 401, "needs login");
  } finally {
    await call("PUT", "/api/admin/settings", { content: orig });
  }
  assert.equal((await call("GET", "/api/content", undefined, false)).json.content.about.title, orig.about.title, "restored");
});

skip("services: admin can add a service with its own photo, replace/remove it (file is cleaned up), and bad input is refused", async () => {
  const sharp = (await import("sharp")).default;
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  const orig = (await call("GET", "/api/admin/settings")).json.services as any[];
  assert.ok(orig.length > 0);
  const photo = await sharp({ create: { width: 900, height: 600, channels: 3, background: { r: 80, g: 160, b: 90 } } }).jpeg().toBuffer();
  const up = async () => { const f = new FormData(); f.append("files", new Blob([new Uint8Array(photo)], { type: "image/jpeg" }), "s.jpg"); const r = await fetch(BASE + "/api/admin/upload", { method: "POST", headers: { cookie }, body: f }); return ((await r.json()) as { keys: string[] }).keys[0]; };
  const mark = "TEST-SERVICE-" + Date.now();
  let k1 = "", k2 = "";
  try {
    assert.equal((await call("PUT", "/api/admin/settings", { services: [] })).status, 400, "at least one service");
    assert.equal((await call("PUT", "/api/admin/settings", { services: [{ title: "", desc: "", points: [] }] })).status, 400, "title required");
    assert.equal((await call("PUT", "/api/admin/settings", { services: [{ title: "x", desc: "", points: [], image: "../../etc/passwd" }] })).status, 400, "image must be a key issued by the upload endpoint");
    k1 = await up();
    assert.equal((await call("PUT", "/api/admin/settings", { services: [...orig, { title: mark, desc: "d", points: ["a", "b"], image: k1 }] })).status, 200);
    const pub = (await call("GET", "/api/content", undefined, false)).json.services as any[];
    assert.equal(pub.length, orig.length + 1); assert.equal(pub.at(-1).title, mark); assert.equal(pub.at(-1).image, k1);
    assert.equal((await fetch(BASE + "/api/media/" + k1)).status, 200);
    k2 = await up(); // replace the photo: the old file must go
    assert.equal((await call("PUT", "/api/admin/settings", { services: [...orig, { title: mark, desc: "d", points: [], image: k2 }] })).status, 200);
    assert.equal((await fetch(BASE + "/api/media/" + k1)).status, 404, "replaced photo removed");
    assert.equal((await fetch(BASE + "/api/media/" + k2)).status, 200);
  } finally {
    await call("PUT", "/api/admin/settings", { services: orig }); // removes the test service and its photo
  }
  if (k2) assert.equal((await fetch(BASE + "/api/media/" + k2)).status, 404, "removed service's photo deleted");
  assert.deepEqual((await call("GET", "/api/content", undefined, false)).json.services, orig, "restored");
});

skip("photo framing (focus + zoom) is saved for services and projects, and out-of-range values are refused", async () => {
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  const orig = (await call("GET", "/api/admin/settings")).json.services as any[];
  const title = "TEST-FRAME-" + Date.now();
  const body = { title, category: "build", badge: "T", location: "-", desc: "", area: "-", duration: "-", status: null, images: [] as string[] };
  assert.equal((await call("POST", "/api/admin/projects", { ...body, cover: { x: 12, y: 34, zoom: 9 } })).status, 400, "zoom above 3");
  assert.equal((await call("POST", "/api/admin/projects", { ...body, cover: { x: -5, y: 34, zoom: 1 } })).status, 400, "x below 0");
  assert.equal((await call("POST", "/api/admin/projects", body)).status, 200, "cover optional: defaults to no adjustment");
  async function await_items() { return (await call("GET", "/api/admin/projects")).json.items as any[]; }
  const created = (await await_items()).find((p: any) => p.title === title);
  assert.deepEqual(created.cover, { x: 50, y: 50, zoom: 1 });
  try {
    assert.equal((await call("PUT", "/api/admin/projects", { ...body, id: created.id, cover: { x: 12, y: 34, zoom: 2 } })).status, 200);
    assert.deepEqual((await (await_items())).find((p: any) => p.id === created.id).cover, { x: 12, y: 34, zoom: 2 });
    assert.deepEqual(((await call("GET", "/api/content", undefined, false)).json.projects as any[]).find((p) => p.id === created.id).cover, { x: 12, y: 34, zoom: 2 }, "public content carries it");
    const svc = orig.map((s, i) => (i === 0 ? { ...s, focus: { x: 80, y: 15, zoom: 1.4 } } : s));
    assert.equal((await call("PUT", "/api/admin/settings", { services: svc })).status, 200);
    assert.deepEqual(((await call("GET", "/api/content", undefined, false)).json.services as any[])[0].focus, { x: 80, y: 15, zoom: 1.4 });
    assert.equal((await call("PUT", "/api/admin/settings", { services: orig.map((s, i) => (i === 0 ? { ...s, focus: { x: 150, y: 0, zoom: 1 } } : s)) })).status, 400, "x above 100");
  } finally {
    await call("DELETE", `/api/admin/projects?id=${created.id}`);
    await call("PUT", "/api/admin/settings", { services: orig });
  }
});
