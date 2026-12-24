#!/usr/bin/env node
// ทดสอบทุกชั้นด้วยคำสั่งเดียว บนฐานข้อมูลทดสอบใหม่ (SQLite ใน .data/) — ไม่แตะข้อมูลจริง
//   npm run test:all        (ต้อง build แล้ว: node scripts/local.mjs start ทำ build ให้ หรือ npx next build)
// unit → security/smoke (HTTP) → E2E API (functional/integration/system/regression) → acceptance 12 ข้อ → UI (ถ้ามีเบราว์เซอร์)
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dataDir = path.join(root, '.data'); fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
const PORT = '30431';
const jwt = randomBytes(48).toString('base64');
const adminPw = 'T' + randomBytes(8).toString('hex') + 'a1';
const sqliteSchema = path.join(root, 'prisma', 'sqlite', 'schema.prisma');
const base = { ...process.env, DB_PROVIDER: 'sqlite', JWT_SECRET: jwt, SEED_ADMIN_PASSWORD: adminPw };
const results = [];
const run = (name, cmd, args, env = {}, quiet = true) => {
  const r = spawnSync(cmd, args, { cwd: root, env: { ...base, ...env }, encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = out.match(/(\d+) passed, (\d+) failed/) || out.match(/ℹ pass (\d+)[\s\S]*?ℹ fail (\d+)/) || out.match(/PASSED: (\d+)\/(\d+)/);
  results.push({ name, ok: r.status === 0, detail: m ? m[0].replace(/\s+/g, ' ') : `exit ${r.status}` });
  if (r.status !== 0 && !quiet) console.log(out.slice(-1500));
  if (r.status !== 0) console.log(`\n--- ${name} (last lines) ---\n` + out.split('\n').filter((l) => /FAIL|❌|Error|error/.test(l)).slice(0, 12).join('\n'));
  return r.status === 0;
};
const freshDb = (file) => {
  const f = path.join(dataDir, file); for (const s of ['', '-journal']) fs.rmSync(f + s, { force: true });
  const env = { DATABASE_URL: `file:${f}` };
  spawnSync('node', ['scripts/local.mjs', 'setup'], { cwd: root, env: { ...base, ...env, SEED_ADMIN_PASSWORD: adminPw }, encoding: 'utf8' }); // regenerates sqlite client
  // local.mjs uses its own DB path; build the test DB explicitly:
  spawnSync('npx', ['prisma', 'db', 'push', '--schema', sqliteSchema, '--skip-generate'], { cwd: root, env: { ...base, ...env }, encoding: 'utf8' });
  spawnSync('node', ['scripts/seed.mjs'], { cwd: root, env: { ...base, ...env }, encoding: 'utf8' });
  return env;
};

console.log('[test-all] unit');
run('unit', 'npm', ['run', 'test:unit']);

const srvEnv = freshDb('boq-test.db');
const server = spawn('npx', ['next', 'start', '-H', '127.0.0.1', '-p', PORT], { cwd: root, env: { ...base, ...srvEnv }, stdio: 'ignore' });
let up = false;
for (let i = 0; i < 40 && !up; i++) { try { up = (await fetch(`http://127.0.0.1:${PORT}/health`)).ok; } catch { await new Promise((r) => setTimeout(r, 1000)); } }
if (!up) { console.error('test server did not start (did you build?)'); server.kill(); process.exit(1); }
const url = `http://127.0.0.1:${PORT}`;
try {
  console.log('[test-all] security + smoke (HTTP)');
  run('security/smoke', 'node', ['scripts/security-test.mjs'], { BASE_URL: url });
  console.log('[test-all] e2e api (functional/integration/system)');
  run('e2e-api', 'node', ['scripts/e2e-api.mjs'], { BASE_URL: url, ADMIN_PASSWORD: adminPw });
  console.log('[test-all] ui (browser)');
  const hasBrowser = spawnSync('node', ['-e', "import('playwright-core').then(async m=>{const b=await (process.env.BROWSER==='firefox'?m.firefox:m.chromium).launch();await b.close()}).catch(()=>process.exit(3))"], { cwd: root, env: base }).status === 0;
  if (hasBrowser) run('e2e-ui', 'node', ['scripts/e2e-ui.mjs'], { BASE_URL: url, ADMIN_PASSWORD: adminPw });
  else results.push({ name: 'e2e-ui', ok: null, detail: 'SKIPPED: no usable browser on this machine' });
} finally { server.kill(); }

console.log('[test-all] acceptance (12 scenarios, direct DB)');
const accEnv = freshDb('boq-acc-test.db');
run('acceptance', 'node', ['scripts/test-acceptance.mjs'], accEnv);

console.log('\n==== SUMMARY ====');
for (const r of results) console.log(`${r.ok === true ? 'PASS' : r.ok === false ? 'FAIL' : 'SKIP'}  ${r.name.padEnd(16)} ${r.detail}`);
process.exit(results.some((r) => r.ok === false) ? 1 : 0);
