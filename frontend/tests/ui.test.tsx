import "./dom-setup";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { ReactElement } from "react";
import fs from "node:fs";
import path from "node:path";
import Portfolio from "../components/Portfolio";
import Estimator from "../components/Estimator";
import ExtensionStudio from "../components/Extension";
import AreaExplorer from "../components/AreaExplorer";
import MobileTabBar from "../components/MobileTabBar";
import Header from "../components/Header";
import Reviews from "../components/Reviews";
import { StarPicker } from "../components/Stars";
import { InquiryForm, ReviewForm } from "../components/Forms";
import { defaultContent, defaultServices, defaultSite } from "./fixtures";

const seed = JSON.parse(fs.readFileSync(path.join(process.cwd(), "tests", "portfolio.fixture.json"), "utf8")).map((p: object, i: number) => ({ id: "s" + i, ...p }));
let root: Root | null = null;
let host: HTMLElement;
const realFetch = globalThis.fetch;

async function mount(el: ReactElement) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root!.render(el); });
  return host;
}
afterEach(async () => {
  if (root) await act(async () => { root!.unmount(); });
  root = null; host?.remove(); document.body.style.overflow = ""; globalThis.fetch = realFetch;
});
const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); });
const byText = (scope: ParentNode, sel: string, text: string) => [...scope.querySelectorAll(sel)].find((e) => e.textContent?.includes(text)) as HTMLElement | undefined;
const type = async (el: HTMLInputElement | HTMLTextAreaElement, value: string) => act(async () => {
  const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});

test("StarPicker: clicking a star sets the rating", async () => {
  const h = await mount(<form><StarPicker /></form>);
  const hidden = h.querySelector<HTMLInputElement>('input[name="rating"]')!;
  assert.equal(hidden.value, "5");
  const stars = h.querySelectorAll('[role="radio"]');
  assert.equal(stars.length, 5);
  await click(stars[2]);
  assert.equal(hidden.value, "3");
  assert.equal(stars[2].getAttribute("aria-checked"), "true");
  await click(stars[0]);
  assert.equal(hidden.value, "1");
});

test("ReviewForm: submits the chosen star rating to /api/reviews", async () => {
  const box: { sent?: { url: string; body: Record<string, string> } } = {};
  globalThis.fetch = (async (url: string, init: RequestInit) => { box.sent = { url, body: JSON.parse(String(init.body)) }; return new Response(JSON.stringify({ success: true, message: "ส่งรีวิวแล้ว" }), { status: 200 }); }) as typeof fetch;
  const h = await mount(<ReviewForm />);
  await type(h.querySelector('input[name="name"]')!, "ลูกค้าทดสอบ");
  await type(h.querySelector('textarea[name="comment"]')!, "งานดีมาก");
  await click(h.querySelectorAll('[role="radio"]')[3]);
  await act(async () => { h.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  const sent = box.sent!;
  assert.ok(sent, "fetch was called");
  assert.equal(sent.url, "/api/reviews");
  assert.equal(sent.body.rating, "4");
  assert.equal(sent.body.name, "ลูกค้าทดสอบ");
  assert.ok(h.textContent?.includes("ส่งรีวิวแล้ว"));
});

test("InquiryForm: shows server error message when the API rejects", async () => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ success: false, error: "ข้อมูลไม่ครบหรือไม่ถูกต้อง" }), { status: 400 })) as typeof fetch;
  const h = await mount(<InquiryForm />);
  await act(async () => { h.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  assert.ok(h.textContent?.includes("ข้อมูลไม่ครบหรือไม่ถูกต้อง"));
});

test("AreaExplorer: clicking a province points the map at it; click again resets", async () => {
  const h = await mount(<AreaExplorer areas={defaultContent.areas} officeMap={defaultContent.officeMap} />);
  const frame = () => h.querySelector("iframe")!.getAttribute("src")!;
  assert.match(frame(), /13\.8659277,100\.7170752/);
  await click(byText(h, "button", "นนทบุรี")!);
  assert.ok(frame().includes(encodeURIComponent("จังหวัดนนทบุรี")), frame());
  assert.ok(h.textContent?.includes("กำลังโหลดแผนที่ นนทบุรี"), "shows loading indicator while map switches");
  await act(async () => { h.querySelector("iframe")!.dispatchEvent(new Event("load")); });
  assert.ok(!h.textContent?.includes("กำลังโหลดแผนที่"), "hides loading indicator once loaded");
  await click(byText(h, "button", "กรุงเทพฯ")!);
  assert.ok(frame().includes(encodeURIComponent("กรุงเทพมหานคร")), frame());
  await click(byText(h, "button", "กรุงเทพฯ")!);
  assert.match(frame(), /13\.8659277/);
  assert.equal(byText(h, "button", "อื่นๆ ตามตกลง"), undefined, "non-place chip must not be clickable");
  assert.ok(byText(h, "span", "อื่นๆ ตามตกลง"));
});

test("Portfolio: category filter, open modal, close with Esc and the close button", async () => {
  const h = await mount(<Portfolio projects={seed} />);
  const cards = () => [...h.querySelectorAll("button")].filter((b) => b.className.includes("group sheet"));
  const all = cards().length;
  assert.equal(all, seed.length);
  const tab = [...h.querySelectorAll('[role="tab"]')].find((t) => !t.textContent!.includes("ทั้งหมด") && t.getAttribute("aria-selected") === "false")!;
  await click(tab);
  assert.ok(cards().length > 0 && cards().length <= all);
  await click(cards()[0]);
  const dlg = () => document.querySelector('[role="dialog"]');
  assert.ok(dlg(), "modal opened");
  assert.equal(document.body.style.overflow, "hidden");
  await act(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  assert.equal(dlg(), null, "Esc closes");
  assert.equal(document.body.style.overflow, "");
  await click(cards()[0]);
  await click(byText(document.body, "button", "ปิด")!);
  assert.equal(dlg(), null, "close button closes");
});

test("Portfolio: empty category message", async () => {
  const h = await mount(<Portfolio projects={[]} />);
  assert.ok(h.textContent?.includes("ยังไม่มีผลงานในหมวดนี้"));
});

test("Estimator: type, grade and area change the estimate", async () => {
  const h = await mount(<Estimator site={defaultSite} />);
  const total = () => h.textContent!.match(/฿([\d,]+)/)![1];
  assert.equal(total(), "2,175,000");
  await click(byText(h, "button", "รีโนเวททั้งหลัง")!);
  assert.equal(total(), "975,000");
  await click(byText(h, "button", "Premium")!);
  assert.equal(total(), "1,218,750");
  await type(h.querySelector('input[type="range"]')!, "300");
  assert.equal(total(), "2,437,500");
  assert.ok(h.textContent!.includes("5 - 7 เดือน"));
});

test("ExtensionStudio: tabs switch the panel to the matching service", async () => {
  const h = await mount(<ExtensionStudio services={defaultServices} />);
  const tabs = h.querySelectorAll('[role="tab"]');
  assert.equal(tabs.length, 3);
  assert.ok(h.textContent!.includes(defaultServices[0].desc));
  await click(tabs[1]);
  assert.ok(h.textContent!.includes(defaultServices[3].desc));
  assert.equal(tabs[1].getAttribute("aria-selected"), "true");
  await click(tabs[2]);
  assert.ok(h.textContent!.includes(defaultServices[4].desc));
});

test("Header: burger opens and closes the mobile menu; menu links close it", async () => {
  const h = await mount(<Header site={defaultSite} topBar={defaultContent.topBar} />);
  const burger = h.querySelector<HTMLElement>('button[aria-label="เมนู"]')!;
  const menu = () => h.querySelector("nav.max-h-\\[75vh\\]");
  assert.equal(menu(), null);
  await click(burger);
  assert.ok(menu());
  assert.equal(burger.getAttribute("aria-expanded"), "true");
  await click(menu()!.querySelector("a")!);
  assert.equal(menu(), null);
  assert.equal(h.querySelector('a[href="/admin"]'), null, "admin link lives in the footer, not the header");
});

test("MobileTabBar: five tabs pointing at existing section ids", async () => {
  const ids = ["top", "services", "projects", "estimator", "contact"];
  const h = await mount(<MobileTabBar />);
  const links = [...h.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  assert.deepEqual(links, ids.map((i) => (i === "contact" || i === "projects" ? "/" + i : "/#" + i)));
  assert.equal(h.querySelector('[aria-current="true"]')?.textContent, "หน้าแรก");
});

test("Reviews: stars match the rating and review form is present", async () => {
  const h = await mount(<Reviews reviews={[{ id: "1", name: "ก", role: "ข", rating: 4, comment: "ดี", approved: true }]} />);
  assert.ok(h.querySelector('[aria-label="4 จาก 5 ดาว"]'));
  assert.ok(h.querySelector('input[name="rating"]'));
});

test("InquiryForm: a CTA elsewhere on the page can prefill service and details", async () => {
  const h = await mount(<InquiryForm />);
  await act(async () => { window.dispatchEvent(new CustomEvent("pp:prefill-inquiry", { detail: { service: "สร้างบ้านใหม่", details: "สนใจงานแบบ: ทาวน์โฮม" } })); });
  assert.equal((h.querySelector('select[name="service"]') as HTMLSelectElement).value, "สร้างบ้านใหม่");
  assert.equal((h.querySelector('textarea[name="details"]') as HTMLTextAreaElement).value, "สนใจงานแบบ: ทาวน์โฮม");
});

test("TrustSection: shows registration/licence only when filled in", async () => {
  const { TrustSection } = await import("../components/Sections");
  let h = await mount(<TrustSection site={defaultSite} guarantees={defaultContent.guarantees} officeMap={defaultContent.officeMap} />);
  assert.ok(h.textContent!.includes("จ่ายตามเนื้องานจริง"));
  assert.ok(!h.textContent!.includes("เลขทะเบียนนิติบุคคล"));
  await act(async () => { root!.unmount(); }); host.remove();
  h = await mount(<TrustSection site={{ ...defaultSite, regNo: "0105500000000" }} guarantees={defaultContent.guarantees} officeMap={defaultContent.officeMap} />);
  assert.ok(h.textContent!.includes("0105500000000"));
});

test("CallLink: tapping shows the number and only dials after confirming; cancel closes", async () => {
  const { default: CallLink } = await import("../components/CallLink");
  const h = await mount(<CallLink phone="089-123-4567">โทร</CallLink>);
  const link = h.querySelector("a") as HTMLAnchorElement;
  assert.equal(link.getAttribute("href"), "tel:0891234567");
  const ev = new window.MouseEvent("click", { bubbles: true, cancelable: true });
  await act(async () => { link.dispatchEvent(ev); });
  assert.equal(ev.defaultPrevented, true, "the first tap must not dial");
  assert.equal(document.querySelector('[data-testid="call-number"]')?.textContent, "089-123-4567");
  const confirm = [...document.querySelectorAll("a")].find((a) => a.textContent?.includes("ยืนยัน")) as HTMLAnchorElement;
  assert.equal(confirm.getAttribute("href"), "tel:0891234567");
  await act(async () => { ([...document.querySelectorAll("button")].find((b) => b.textContent === "ยกเลิก") as HTMLButtonElement).click(); });
  assert.equal(document.querySelector('[data-testid="call-number"]'), null);
});

test("admin SaveButton: green 'success' on the button after a good save, red 'failed' + reason on the same button after a bad one", async () => {
  const { SaveButton, useSaveState } = await import("../components/admin/AdminApp");
  let outcome: { success: boolean; error?: string } = { success: true };
  function Harness() {
    const [st, run] = useSaveState();
    return <SaveButton type="button" label="บันทึกข้อมูล" st={st} onClick={() => run(async () => outcome)} />;
  }
  const h = await mount(<Harness />);
  const btn = () => h.querySelector("button")!;
  assert.equal(btn().textContent, "บันทึกข้อมูล");
  assert.ok(!/emerald|red-600/.test(btn().className), "neutral before saving");
  await click(btn());
  assert.equal(btn().textContent, "บันทึกสำเร็จ ✓");
  assert.match(btn().className, /bg-emerald-600/, "green on success");
  assert.equal(h.querySelector('[role="alert"]'), null);
  outcome = { success: false, error: "รหัสผ่านไม่ถูกต้อง" };
  await click(btn());
  assert.equal(btn().textContent, "บันทึกไม่สำเร็จ ✕");
  assert.match(btn().className, /bg-red-600/, "red on failure");
  assert.equal(h.querySelector('[role="alert"]')?.textContent, "รหัสผ่านไม่ถูกต้อง", "reason shown next to the same button");
});

test("admin login: eye toggle reveals and hides the password", async () => {
  const { default: AdminApp } = await import("../components/admin/AdminApp");
  const h = await mount(<AdminApp initialAuthed={false} preview={false} />);
  const input = h.querySelector<HTMLInputElement>('input[autoComplete="current-password"], input[autocomplete="current-password"]')!;
  const toggle = h.querySelector<HTMLButtonElement>('button[aria-label="แสดงรหัสผ่าน"]')!;
  assert.equal(input.type, "password");
  assert.equal(toggle.getAttribute("aria-pressed"), "false");
  await click(toggle);
  assert.equal(input.type, "text");
  assert.equal(toggle.getAttribute("aria-label"), "ซ่อนรหัสผ่าน");
  assert.equal(toggle.getAttribute("aria-pressed"), "true");
  await click(toggle);
  assert.equal(input.type, "password");
});

test("ContactInfo: renders the new LINE QR code image and QR add-friend links", async () => {
  const { ContactInfo } = await import("../components/Sections");
  const h = await mount(<ContactInfo site={defaultSite} />);
  const qr = h.querySelector<HTMLImageElement>('img[src="/line-qr.png"]');
  assert.ok(qr, "LINE QR image must be rendered");
  const lineLinks = [...h.querySelectorAll<HTMLAnchorElement>('a[href="https://line.me/ti/p/LfMx5xVkK3"]')];
  assert.ok(lineLinks.length >= 2, "QR link and add-friend buttons must point to the LINE QR URL");
});
