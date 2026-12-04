/* eslint-disable @typescript-eslint/no-explicit-any */
// End-to-end checks of the ADMIN PAGE: the real React admin app is rendered (jsdom), a "user" clicks/types, and every save goes
// through the real web app + backend. Needs the stack running (BASE_URL, ADMIN_PASSWORD) — use the isolated test stack, never your live data.
import "./dom-setup";
import { after, before, test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import AdminApp from "../components/admin/AdminApp";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:30410";
const PASSWORD = process.env.ADMIN_PASSWORD ?? "1234";
const realFetch = globalThis.fetch;
let up = false, cookie = "";
const IP = "10.66." + Math.floor(Math.random() * 250) + "." + (Math.floor(Math.random() * 250) + 1);
const api = async (method: string, url: string, body?: unknown) => {
  const r = await realFetch(BASE + url, { method, headers: { "content-type": "application/json", origin: BASE, "x-forwarded-for": IP, ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const set = r.headers.get("set-cookie"); if (set && /pp_admin=/.test(set)) cookie = set.split(";")[0];
  return { status: r.status, json: (await r.json().catch(() => ({}))) as any };
};

before(async () => {
  up = await realFetch(BASE + "/health").then((r) => r.ok).catch(() => false);
  if (!up) return;
  await api("POST", "/api/admin/login", { password: PASSWORD });
  // the app calls relative URLs: send them to the real server, as the admin's browser session would
  globalThis.fetch = ((url: any, init: any = {}) => realFetch(typeof url === "string" && url.startsWith("/") ? BASE + url : url, { ...init, headers: { origin: BASE, "x-forwarded-for": IP, cookie, ...(init.headers ?? {}) } })) as typeof fetch;
  (window as any).confirm = () => true; (globalThis as any).confirm = () => true;
});
after(() => { globalThis.fetch = realFetch; });

let root: Root | null = null; let host: HTMLElement | null = null;
async function open() {
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(<AdminApp initialAuthed={true} preview={false} />); });
  await settle();
  return host;
}
async function close() { if (root) await act(async () => { root!.unmount(); }); root = null; host?.remove(); host = null; }
const settle = async (ms = 120) => { await act(async () => { await new Promise((r) => setTimeout(r, ms)); }); };
async function waitFor(cond: () => boolean, ms = 6000) { const t0 = Date.now(); while (!cond() && Date.now() - t0 < ms) await settle(80); return cond(); }
const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
const byText = (scope: ParentNode, sel: string, text: string) => [...scope.querySelectorAll(sel)].find((e) => e.textContent?.includes(text)) as HTMLElement | undefined;
const field = (scope: ParentNode, label: string, nth = 0) => [...scope.querySelectorAll("label")].filter((l) => l.querySelector("span")?.textContent === label).map((l) => l.querySelector("input,textarea"))[nth] as HTMLInputElement | HTMLTextAreaElement;
const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => act(async () => {
  const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value); el.dispatchEvent(new Event("input", { bubbles: true }));
});
const tab = async (h: HTMLElement, hint: string) => { await click(byText(h, "nav button", hint) ?? byText(h, "button", hint)!); await settle(300); };
const submitBtn = (h: HTMLElement, label: string) => [...h.querySelectorAll("button")].find((b) => [label, "บันทึกสำเร็จ ✓", "บันทึกไม่สำเร็จ ✕", "กำลังบันทึก..."].includes(b.textContent ?? "")) as HTMLButtonElement; // the save button keeps its place but changes its text/colour
const skip = (name: string, fn: (t: TestContext) => Promise<void>) => test(name, async (t) => { if (!up) return t.skip("server not running"); try { await fn(t); } finally { await close(); } });
const M = () => "ทดสอบ" + Date.now().toString().slice(-6);

skip("admin UI: services tab — edit a service title, save: button turns green and the public site shows it", async () => {
  const orig = (await api("GET", "/api/admin/settings")).json.services; const m = M();
  try {
    const h = await open(); await tab(h, "เพิ่ม แก้ไข ลบบริการ");
    const title = field(h, "ชื่อบริการ", 0); assert.ok(title, "service title input rendered");
    await type(title, "บริการ " + m);
    const save = submitBtn(h, "บันทึกบริการ"); assert.ok(save); await click(save);
    assert.ok(await waitFor(() => /บันทึกสำเร็จ/.test(h.textContent ?? "")), "success shown");
    assert.match(submitBtn(h, "บันทึกสำเร็จ ✓").className, /bg-emerald-600/, "green");
    assert.equal((await api("GET", "/api/content")).json.services[0].title, "บริการ " + m, "public content changed");
  } finally { await api("PUT", "/api/admin/settings", { services: orig }); }
});

skip("admin UI: services tab — add a new service and delete it", async () => {
  const orig = (await api("GET", "/api/admin/settings")).json.services; const m = M();
  try {
    const h = await open(); await tab(h, "เพิ่ม แก้ไข ลบบริการ");
    const before = h.querySelectorAll('input[required]').length;
    await click(submitBtn(h, "เพิ่มบริการ")); await settle();
    assert.equal(h.querySelectorAll('input[required]').length, before + 1, "one more service card");
    const empty = [...h.querySelectorAll<HTMLInputElement>('input[required]')].find((i) => i.value === "")!; await type(empty, "ใหม่ " + m);
    await click(submitBtn(h, "บันทึกบริการ")); assert.ok(await waitFor(() => /บันทึกสำเร็จ/.test(h.textContent ?? "")));
    assert.ok(((await api("GET", "/api/content")).json.services as any[]).some((s) => s.title === "ใหม่ " + m));
    const del = [...h.querySelectorAll("button")].filter((b) => b.textContent === "ลบบริการนี้").at(-1)!; await click(del); await settle();
    await click(submitBtn(h, "บันทึกบริการ")); assert.ok(await waitFor(() => /บันทึกสำเร็จ/.test(h.textContent ?? "")));
    assert.ok(!((await api("GET", "/api/content")).json.services as any[]).some((s) => s.title === "ใหม่ " + m), "removed");
  } finally { await api("PUT", "/api/admin/settings", { services: orig }); }
});

skip("admin UI: services tab — an empty title is refused and the button turns RED with the reason", async () => {
  const orig = (await api("GET", "/api/admin/settings")).json.services;
  try {
    const h = await open(); await tab(h, "เพิ่ม แก้ไข ลบบริการ");
    await click(submitBtn(h, "เพิ่มบริการ")); await settle();
    const form = h.querySelector("form")!; const empty = [...h.querySelectorAll<HTMLInputElement>('input[required]')].find((i) => i.value === "")!; empty.removeAttribute("required"); // bypass the browser-side check to prove the server also refuses
    await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }); 
    assert.ok(await waitFor(() => /บันทึกไม่สำเร็จ/.test(h.textContent ?? "")), "failure shown");
    assert.match(submitBtn(h, "บันทึกไม่สำเร็จ ✕").className, /bg-red-600/, "red");
    assert.ok(h.querySelector('[role="alert"]')?.textContent, "reason next to the button");
    assert.deepEqual((await api("GET", "/api/content")).json.services, orig, "nothing was saved");
  } finally { await api("PUT", "/api/admin/settings", { services: orig }); }
});

skip("admin UI: contact info tab — change the phone, save, site shows it", async () => {
  const orig = (await api("GET", "/api/admin/settings")).json.site;
  try {
    const h = await open(); await tab(h, "เบอร์โทร LINE เรทประเมินราคา");
    await type(field(h, "เบอร์โทรหลัก"), "099-123-4567");
    await click(submitBtn(h, "บันทึกข้อมูล")); assert.ok(await waitFor(() => /บันทึกสำเร็จ/.test(h.textContent ?? "")));
    assert.equal((await api("GET", "/api/content")).json.site.phone, "099-123-4567");
    assert.ok((await realFetch(BASE + "/contact").then((r) => r.text())).includes("099-123-4567"), "contact page shows it");
  } finally { await api("PUT", "/api/admin/settings", { site: orig }); }
});

skip("admin UI: page-content tab — edit an FAQ question and the map; a bad map value turns the button red", async () => {
  const orig = (await api("GET", "/api/admin/settings")).json.content; const m = M();
  try {
    const h = await open(); await tab(h, "เกี่ยวกับเรา ขั้นตอน การันตี");
    await type(field(h, "คำถาม", 0), "คำถาม " + m);
    await type(field(h, "ละติจูด (Lat)"), "abc");
    await click(submitBtn(h, "บันทึกเนื้อหา")); assert.ok(await waitFor(() => /บันทึกไม่สำเร็จ/.test(h.textContent ?? "")), "bad latitude -> red");
    assert.match(h.querySelector('[role="alert"]')?.textContent ?? "", /พิกัด/);
    assert.equal((await api("GET", "/api/content")).json.content.faqs[0].q, orig.faqs[0].q, "nothing saved yet");
    await type(field(h, "ละติจูด (Lat)"), "13.8");
    await click(submitBtn(h, "บันทึกเนื้อหา")); assert.ok(await waitFor(() => /บันทึกสำเร็จ/.test(h.textContent ?? "")), "fixed -> green");
    const pub = (await api("GET", "/api/content")).json.content; assert.equal(pub.faqs[0].q, "คำถาม " + m); assert.equal(pub.officeMap.lat, 13.8);
  } finally { await api("PUT", "/api/admin/settings", { content: orig }); }
});

skip("admin UI: projects tab — add a project (green, closes the editor, appears in the list), then delete it", async () => {
  const m = M();
  const h = await open(); await tab(h, "เพิ่ม แก้ไข ลบผลงาน");
  await click(byText(h, "button", "เพิ่มผลงาน")!); await settle();
  await type(field(h, "ชื่อโครงการ *"), "ผลงาน " + m);
  const save = submitBtn(h, "บันทึกผลงาน"); assert.ok(save, "save button"); await click(save);
  assert.ok(await waitFor(() => /บันทึกสำเร็จ/.test(h.textContent ?? "")), "green success on the button");
  assert.ok(await waitFor(() => (h.textContent ?? "").includes("ผลงาน " + m), 6000), "editor closes and the new project is listed");
  const id = ((await api("GET", "/api/admin/projects")).json.items as any[]).find((p) => p.title === "ผลงาน " + m)?.id;
  assert.ok(id, "saved in the backend");
  assert.ok((await realFetch(BASE + "/projects").then((r) => r.text())).includes("ผลงาน " + m), "shows on /projects");
  await api("DELETE", `/api/admin/projects?id=${id}`);
});

skip("admin UI: reviews tab — add a review by hand; password tab — wrong current password turns the button red", async () => {
  const m = M();
  let h = await open(); await tab(h, "อนุมัติหรือซ่อนรีวิว");
  await type(field(h, "ชื่อลูกค้า *"), "ลูกค้า " + m); await type(field(h, "ข้อความรีวิว *"), "รีวิว " + m);
  await click(submitBtn(h, "เพิ่มรีวิว")); assert.ok(await waitFor(() => /บันทึกสำเร็จ/.test(h.textContent ?? "")));
  const r = ((await api("GET", "/api/admin/reviews")).json.items as any[]).find((x) => x.comment === "รีวิว " + m); assert.ok(r, "review saved");
  await api("DELETE", `/api/admin/reviews?id=${r.id}`);
  await close(); h = await open(); await tab(h, "เปลี่ยนรหัสเข้าหลังบ้าน");
  await type(field(h, "รหัสผ่านปัจจุบัน"), "definitely-wrong"); await type(field(h, "รหัสผ่านใหม่"), "A-brand-new-password-12");
  await click(submitBtn(h, "เปลี่ยนรหัสผ่าน")); assert.ok(await waitFor(() => /บันทึกไม่สำเร็จ/.test(h.textContent ?? "")), "wrong current password -> red");
  assert.equal((await api("POST", "/api/admin/login", { password: PASSWORD })).status, 200, "password unchanged");
});

skip("admin UI: login screen — wrong password shows an error; 'forgot password' answers; reset form appears for a reset link", async () => {
  const { default: App } = await import("../components/admin/AdminApp");
  const mountLogin = async (token = "") => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); await act(async () => { root!.render(<App initialAuthed={false} preview={false} resetToken={token} />); }); await settle(); return host; };
  let h = await mountLogin();
  await type(h.querySelector<HTMLInputElement>('input[type="password"]')!, "wrong-password-abc");
  await act(async () => { h.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  assert.ok(await waitFor(() => /ไม่ถูกต้อง|ผิด/.test(h.textContent ?? "")), "error shown for a wrong password");
  await click(byText(h, "button", "ลืมรหัสผ่าน")!); assert.ok(await waitFor(() => /ส่งลิงก์ตั้งรหัสผ่านใหม่|ลิงก์/.test(h.textContent ?? "")), "generic recovery answer shown");
  await close(); h = await mountLogin("x".repeat(43));
  assert.ok(h.textContent?.includes("ตั้งรหัสผ่านใหม่"), "reset form for a link");
  await type(h.querySelectorAll<HTMLInputElement>('input[type="password"]')[0], "short"); await type(h.querySelectorAll<HTMLInputElement>('input[type="password"]')[1], "short");
  await act(async () => { h.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }); await settle();
  assert.match(h.textContent ?? "", /อย่างน้อย 12/, "short new password refused in the form");
});

skip("admin UI: an expired session sends the admin back to the login screen (instead of a pile of errors)", async () => {
  const saved = cookie; cookie = "pp_admin=expired.invalid";
  try {
    const h = await open();
    assert.ok(await waitFor(() => /เข้าสู่ระบบหลังบ้าน/.test(h.textContent ?? "")), "login screen shown");
  } finally { cookie = saved; }
});
