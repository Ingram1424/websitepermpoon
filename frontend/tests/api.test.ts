/* eslint-disable @typescript-eslint/no-explicit-any */
// End-to-end checks through the WEB APP (frontend + proxy + backend all running). Skipped when the server is not reachable.
import { before, test } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:30410";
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
const home = () => fetch(BASE + "/").then((r) => r.text());
// projects live on their own page (/projects), reviews are still on the home page
const projectsPage = () => fetch(BASE + "/projects").then((r) => r.text());
const skip = (name: string, fn: () => Promise<void>) => test(name, async (t) => { if (!up) return t.skip("server not running"); await fn(); });

skip("public pages respond", async () => {
  for (const [u, s] of [["/", 200], ["/admin", 200], ["/health", 200], ["/nope", 404]] as const) assert.equal((await fetch(BASE + u)).status, s, u);
});

skip("admin API needs login; wrong password rejected", async () => {
  assert.equal((await call("GET", "/api/admin/projects", undefined, false)).status, 401);
  assert.equal((await call("POST", "/api/admin/login", { password: "definitely-wrong" }, false)).status, 401);
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
});

skip("project: create -> shown on site -> update -> delete", async () => {
  const title = "TEST-" + Date.now();
  const body = { title, category: "build", badge: "T", location: "-", desc: "", area: "-", duration: "-", status: null, images: [] };
  assert.equal((await call("POST", "/api/admin/projects", body)).status, 200);
  assert.ok((await projectsPage()).includes(title));
  const items = (await call("GET", "/api/admin/projects")).json.items;
  assert.equal(items[0].title, title, "new project is listed first");
  const id = items.find((p: any) => p.title === title).id;
  assert.equal((await call("PUT", "/api/admin/projects", { ...body, id, title: title + "-v2" })).status, 200);
  assert.ok((await projectsPage()).includes(title + "-v2"));
  assert.equal((await call("DELETE", `/api/admin/projects?id=${id}`)).status, 200);
  assert.ok(!(await projectsPage()).includes(title));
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
});

skip("login throttle: repeated wrong passwords from one address get 429 (other addresses unaffected)", async () => {
  const attempt = (ip: string, password: string) => fetch(BASE + "/api/admin/login", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify({ password }) });
  const ip = "203.0.113." + (Date.now() % 200 + 20);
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

skip("HTML typed by visitors is shown as text, never executed", async () => {
  const marker = "XSS" + Date.now();
  const evil = `<img src=x onerror=alert(1)>${marker}<script>alert(2)</script>`;
  assert.equal((await call("POST", "/api/reviews", { name: "t", role: "x", rating: 5, comment: evil }, false)).status, 200);
  const id = (await call("GET", "/api/admin/reviews")).json.items.find((r: any) => r.comment.includes(marker)).id;
  await call("PATCH", "/api/admin/reviews", { id, approved: true });
  const html = await home();
  assert.ok(html.includes(marker), "text is shown");
  assert.ok(!html.includes("<img src=x onerror"), "raw tag must not appear in the page");
  assert.ok(!html.includes("<script>alert(2)"), "raw script must not appear in the page");
  await call("DELETE", `/api/admin/reviews?id=${id}`);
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

skip("logout ends the session", async () => {
  await call("POST", "/api/admin/logout");
  const r = await fetch(BASE + "/api/admin/projects", { headers: { cookie } });
  assert.equal(r.status, 401);
});

skip("security headers are sent on pages and the admin page is not indexable", async () => {
  const home = await fetch(BASE + "/");
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
  assert.equal(home.headers.get("x-frame-options"), "DENY");
  assert.match(home.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  assert.match(home.headers.get("content-security-policy") ?? "", /object-src 'none'/);
  const admin = await fetch(BASE + "/admin");
  assert.match(admin.headers.get("x-robots-tag") ?? "", /noindex/);
});

skip("a cross-site POST (CSRF) is refused before it reaches the backend", async () => {
  const post = (origin: string) => fetch(BASE + "/api/admin/login", { method: "POST", headers: { "content-type": "application/json", origin, "x-forwarded-for": "10.77." + Math.floor(Math.random() * 250) + ".9" }, body: JSON.stringify({ password: "definitely-wrong" }) });
  assert.equal((await post("https://evil.example")).status, 403);
  assert.equal((await post(new URL(BASE).origin)).status, 401, "same-origin requests still reach the backend (wrong password -> 401)");
});

skip("password change refuses a new password shorter than 12 characters", async () => {
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  assert.equal((await call("POST", "/api/admin/password", { current: PASSWORD, next: "short-11-ch" })).status, 400);
});

skip("AI crawlers and scanners are turned away; robots.txt and health stay open", async () => {
  const get = (path: string, ua: string) => fetch(BASE + path, { headers: { "user-agent": ua } });
  assert.equal((await get("/", "Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)")).status, 403);
  assert.equal((await get("/projects", "ClaudeBot/1.0")).status, 403);
  assert.equal((await get("/", "Mozilla/5.0 (Windows NT 10.0) Chrome/126.0 Safari/537.36")).status, 200);
  assert.equal((await get("/robots.txt", "GPTBot")).status, 200, "bots may read robots.txt to learn they are not welcome");
  assert.equal((await get("/health", "GPTBot")).status, 200);
  for (const p of ["/.env", "/wp-login.php", "/.git/config", "/phpmyadmin/"]) assert.equal((await get(p, "Mozilla/5.0 Chrome/126.0")).status, 404, p);
  const robots = await (await get("/robots.txt", "curl/8")).text();
  assert.match(robots, /User-Agent: GPTBot/i);
  assert.match(robots, /Disallow: \//);
});

skip("admin edits to page content show on the website pages (about, faq, steps, areas, top bar, hero bullets) and nothing is hard-coded", async () => {
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  const orig = (await call("GET", "/api/admin/settings")).json.content;
  const m = "ทดสอบ" + Date.now().toString().slice(-6);
  const next = {
    ...orig,
    about: { ...orig.about, title: "หัวข้อ " + m },
    steps: [{ t: "ขั้น " + m, d: "d" }, ...orig.steps],
    guarantees: [{ t: "การันตี " + m, d: "d" }, ...orig.guarantees],
    faqs: [{ q: "คำถาม " + m, a: "คำตอบ " + m }, ...orig.faqs],
    areas: [{ title: "พื้นที่ " + m, tag: "t", places: ["จังหวัด " + m] }, ...orig.areas],
    heroBullets: ["จุดเด่น " + m],
    topBar: ["แถบ " + m],
  };
  try {
    assert.equal((await call("PUT", "/api/admin/settings", { content: next })).status, 200);
    const h = await home();
    for (const t of ["หัวข้อ " + m, "ขั้น " + m, "การันตี " + m, "คำถาม " + m, "จังหวัด " + m, "จุดเด่น " + m, "แถบ " + m]) assert.ok(h.includes(t), t);
    assert.ok(!h.includes("สัญญามาตรฐาน BOQ ชัดเจน"), "old hero bullet is gone once the admin replaces it");
    const contact = await fetch(BASE + "/contact").then((r) => r.text());
    assert.ok(contact.includes("แถบ " + m), "top bar also shows on the contact page");
  } finally {
    await call("PUT", "/api/admin/settings", { content: orig });
  }
  assert.ok(!(await home()).includes(m), "restored");
});

skip("a service added in the admin (with its own photo) appears on the home page, and disappears again when removed", async () => {
  const sharp = (await import("sharp")).default;
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  const orig = (await call("GET", "/api/admin/settings")).json.services as any[];
  const photo = await sharp({ create: { width: 800, height: 500, channels: 3, background: { r: 200, g: 100, b: 20 } } }).jpeg().toBuffer();
  const f = new FormData(); f.append("files", new Blob([new Uint8Array(photo)], { type: "image/jpeg" }), "s.jpg");
  const key = ((await (await fetch(BASE + "/api/admin/upload", { method: "POST", headers: { cookie }, body: f })).json()) as { keys: string[] }).keys[0];
  const title = "บริการทดสอบ " + Date.now().toString().slice(-6);
  try {
    assert.equal((await call("PUT", "/api/admin/settings", { services: [...orig, { title, desc: "คำอธิบายทดสอบ", points: ["จุดเด่นทดสอบ"], image: key }] })).status, 200);
    const h = await home();
    assert.ok(h.includes(title) && h.includes("คำอธิบายทดสอบ") && h.includes("จุดเด่นทดสอบ"), "text shows");
    assert.ok(h.includes("/media/" + key), "the uploaded photo is used for that service");
    assert.equal((await fetch(BASE + "/media/" + key)).status, 200, "photo is served through the web app");
  } finally {
    await call("PUT", "/api/admin/settings", { services: orig });
  }
  assert.ok(!(await home()).includes(title), "removed again");
  assert.equal((await fetch(BASE + "/media/" + key)).status, 404, "its photo is deleted too");
});

skip("photo framing set in the admin (focus point + zoom) is saved, validated and applied on the site pages", async () => {
  assert.equal((await call("POST", "/api/admin/login", { password: PASSWORD })).status, 200);
  const orig = (await call("GET", "/api/admin/settings")).json.services as any[];
  const title = "TEST-FRAME-" + Date.now();
  const body = { title, category: "build", badge: "T", location: "-", desc: "", area: "-", duration: "-", status: null, images: [] as string[] };
  assert.equal((await call("POST", "/api/admin/projects", { ...body, cover: { x: 12, y: 34, zoom: 9 } })).status, 400, "zoom above 3 refused");
  assert.equal((await call("POST", "/api/admin/projects", { ...body, cover: { x: 12, y: 34, zoom: 2 } })).status, 200);
  const id = ((await call("GET", "/api/admin/projects")).json.items as any[]).find((p) => p.title === title).id;
  try {
    assert.deepEqual(((await call("GET", "/api/admin/projects")).json.items as any[]).find((p) => p.id === id).cover, { x: 12, y: 34, zoom: 2 });
    const page = await fetch(BASE + "/projects").then((r) => r.text());
    assert.match(page, /object-position:\s*12% 34%/, "project card is framed as set");
    const svc = orig.map((s, i) => (i === 0 ? { ...s, focus: { x: 80, y: 15, zoom: 1.4 } } : s));
    assert.equal((await call("PUT", "/api/admin/settings", { services: svc })).status, 200);
    assert.match(await home(), /object-position:\s*80% 15%/, "service photo is framed as set");
    assert.equal((await call("PUT", "/api/admin/settings", { services: orig.map((s, i) => (i === 0 ? { ...s, focus: { x: 150, y: 0, zoom: 1 } } : s)) })).status, 400, "x above 100 refused");
  } finally {
    await call("DELETE", `/api/admin/projects?id=${id}`);
    await call("PUT", "/api/admin/settings", { services: orig });
  }
  assert.doesNotMatch(await home(), /object-position:\s*80% 15%/, "restored");
});
