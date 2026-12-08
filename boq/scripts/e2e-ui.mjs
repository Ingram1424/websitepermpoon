#!/usr/bin/env node
// Real-browser E2E (Chromium/Firefox via playwright-core) against a TEST server.
//   BASE_URL=http://127.0.0.1:30431 ADMIN_PASSWORD=... SHOT_DIR=/tmp/x node scripts/e2e-ui.mjs
import { chromium, firefox } from 'playwright-core';
// ต้องมีเบราว์เซอร์ + ไลบรารีระบบ (ใน tw-dev ไม่มี libatk/libgtk จึงรันที่นั่นไม่ได้ — รันบนเครื่องส่วนตัว/CI)
//   npx playwright-core install chromium   (BROWSER=firefox เพื่อใช้ Firefox)
const BASE = process.env.BASE_URL || 'http://127.0.0.1:30431';
const PW = process.env.ADMIN_PASSWORD || '';
const SHOTS = process.env.SHOT_DIR || '';
if (!/:3043[1-9]\b/.test(BASE) && process.env.ALLOW_E2E !== '1') { console.error('Refusing: use a test server 30431–30439.'); process.exit(2); }
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${c ? '' : '  ' + x}`); };

const browser = await (process.env.BROWSER === 'firefox' ? firefox : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 }, locale: 'th-TH' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\/THSarabun|Failed to load resource.*(40[14])/.test(m.text() + '')) errors.push('console: ' + m.text()); });
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: false }); };

// --- login page
await page.goto(BASE + '/login');
ok('UI login: Permpoon branding', (await page.content()).includes('PERMPOON'));
ok('UI login: logo image loads', await page.evaluate(() => { const i = document.querySelector('img'); return !!i && i.complete && i.naturalWidth > 0; }));
const fam = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
ok('UI font: TH Sarabun PSK is first choice', /TH Sarabun PSK/.test(fam), fam);
await shot('01-login');
await page.fill('input[type="text"], input[name="username"]', 'admin');
await page.fill('input[type="password"]', 'wrong-password-1');
await page.click('button[type="submit"]');
await page.waitForSelector('text=ไม่ถูกต้อง', { timeout: 8000 }).then(() => ok('UI login: wrong password shows error', true)).catch(() => ok('UI login: wrong password shows error', false, 'no error text'));
await page.fill('input[type="password"]', PW);
await Promise.all([page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 }), page.click('button[type="submit"]')]).catch(() => {});
ok('UI login: success leaves /login', !new URL(page.url()).pathname.startsWith('/login'), page.url());
await page.waitForLoadState('networkidle').catch(() => {});
await shot('02-dashboard');
const body = await page.locator('body').innerText();
ok('UI dashboard: shows Permpoon, no TW', /เพิ่มพูน|PERMPOON/i.test(body) && !/Technical Water|เทคนิคอล/i.test(body));
ok('UI sidebar logo loads', await page.evaluate(() => [...document.images].some((i) => i.src.includes('logo') && i.naturalWidth > 0)));

// --- navigate all main pages, no JS errors
for (const [p, text] of [['/documents', null], ['/customers', null], ['/projects', null], ['/templates', null], ['/users', null], ['/settings', null], ['/documents/new', null]]) {
  const resp = await page.goto(BASE + p); await page.waitForLoadState('networkidle').catch(() => {});
  ok(`UI page ${p} loads (200, not login)`, resp?.status() === 200 && !page.url().includes('/login'), `${resp?.status()} ${page.url()}`);
}
await shot('03-new-document');

// --- add a customer through the UI
await page.goto(BASE + '/customers'); await page.waitForLoadState('networkidle').catch(() => {});
const cname = 'ZZ-UI ลูกค้าทดสอบ ' + Date.now();
const addBtn = page.getByRole('button', { name: /เพิ่ม/ }).first();
await addBtn.click();
await page.waitForTimeout(400);
const nameInput = page.locator('input[type="text"]').first();
await nameInput.fill(cname);
await page.getByRole('button', { name: /บันทึก|เพิ่มลูกค้า|ยืนยัน/ }).last().click();
await page.waitForTimeout(1200);
ok('UI customer: created and listed', (await page.locator('body').innerText()).includes(cname));
await shot('04-customers');

// --- settings page shows company data
await page.goto(BASE + '/settings'); await page.waitForLoadState('networkidle').catch(() => {});
const sv = await page.locator('input').evaluateAll((els) => els.map((e) => e.value).join('|'));
ok('UI settings: Permpoon company data', sv.includes('เพิ่มพูน') && sv.includes('0105569095178'), sv.slice(0, 120));

// --- logout
const out = page.getByRole('button', { name: /ออกจากระบบ/ }).first();
if (await out.count()) { await out.click(); await page.waitForTimeout(1200); }
await page.goto(BASE + '/documents');
ok('UI logout: protected page redirects to /login', page.url().includes('/login'), page.url());

ok('UI no JS/console errors during run', errors.length === 0, errors.slice(0, 3).join(' || '));
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
