#!/usr/bin/env node
// Black-box HTTP security/smoke/API tests. Needs a RUNNING server.
//   BASE_URL=http://127.0.0.1:30430 JWT_SECRET=<same secret as server> node scripts/security-test.mjs
// DB-independent: every case here is decided before any database access.
import { SignJWT } from 'jose';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:30430';
const SECRET = process.env.JWT_SECRET || '';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`); };
const req = (p, o = {}) => fetch(BASE + p, { redirect: 'manual', ...o });

const sign = (payload, secret = SECRET, exp = '1h') =>
  new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(exp).sign(new TextEncoder().encode(secret));
const user = { userId: 'u1', username: 'tester', name: 'T', role: 'admin', email: 't@x' };

// ---- Smoke
let r = await req('/login');
ok('SMOKE login page 200', r.status === 200, r.status);
const html = await r.text();
ok('SMOKE login shows Permpoon branding', html.includes('PERMPOON'), 'brand missing');
ok('SMOKE no Technical Water leftovers', !/TECHNICAL WATER|เทคนิคอล/i.test(html));
ok('SMOKE logo asset served', (await req('/logo-icon.png')).status === 200);

// ---- Isolation (internal system, separate from the public website)
r = await req('/health');
ok('ISOLATION /health public & 200', r.status === 200 && (await r.json()).status === 'ok', r.status);
r = await req('/robots.txt');
ok('ISOLATION robots.txt disallows all', r.status === 200 && (await r.text()).includes('Disallow: /'));
ok('ISOLATION noindex header on pages', (await req('/login')).headers.get('x-robots-tag')?.includes('noindex'));
ok('ISOLATION noindex meta in login HTML', /<meta name="robots" content="noindex/.test(html));

// ---- Security headers
const h = r.headers;
ok('HDR x-frame-options DENY', h.get('x-frame-options') === 'DENY');
ok('HDR nosniff', h.get('x-content-type-options') === 'nosniff');
ok('HDR CSP present w/ frame-ancestors none', (h.get('content-security-policy') || '').includes("frame-ancestors 'none'"));
ok('HDR HSTS present', !!h.get('strict-transport-security'));
ok('HDR no x-powered-by', !h.get('x-powered-by'));

// ---- AuthN on pages
r = await req('/');
ok('AUTH page without cookie redirects to /login', r.status >= 300 && r.status < 400 && (r.headers.get('location') || '').includes('/login'), r.status);
r = await req('/', { headers: { cookie: 'boq_auth_token=garbage' } });
ok('AUTH garbage cookie rejected', r.status >= 300 && r.status < 400, r.status);
if (SECRET) {
  const forged = await sign(user, 'x'.repeat(40));
  r = await req('/', { headers: { cookie: `boq_auth_token=${forged}` } });
  ok('AUTH token signed with wrong secret rejected', r.status >= 300 && r.status < 400, r.status);
  const expired = await sign(user, SECRET, '-1h').catch(() => null);
  if (expired) { r = await req('/', { headers: { cookie: `boq_auth_token=${expired}` } }); ok('AUTH expired token rejected', r.status >= 300 && r.status < 400, r.status); }
  const good = await sign(user);
  r = await req('/', { headers: { cookie: `boq_auth_token=${good}` } });
  ok('AUTH validly signed token passes middleware', r.status !== 307 && r.status !== 308, r.status);
}

// ---- API authN (handler-level, before DB)
for (const p of ['/api/users', '/api/users/u1/password', '/api/documents', '/api/customers', '/api/projects', '/api/settings', '/api/sequences', '/api/backup', '/api/dashboard/stats', '/api/templates']) {
  r = await req(p);
  ok(`API ${p} unauthenticated -> 401/403`, r.status === 401 || r.status === 403, r.status);
}
r = await req('/api/upload', { method: 'POST', body: new FormData() });
ok('API upload unauthenticated -> 401', r.status === 401, r.status);

// ---- CSRF / origin
r = await req('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: '{}' });
ok('CSRF cross-origin POST blocked (403)', r.status === 403, r.status);

// ---- Login input handling (no DB reached)
r = await req('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'not json' });
ok('LOGIN malformed JSON -> 400 (not 500)', r.status === 400, r.status);
r = await req('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'a', password: 'x'.repeat(500) }) });
ok('LOGIN oversize password -> 400', r.status === 400, r.status);
r = await req('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: { $ne: 1 }, password: { $ne: 1 } }) });
ok('LOGIN non-string credentials -> 400', r.status === 400, r.status);

// ---- Uploads
r = await req('/uploads/anything.png');
ok('UPLOADS unauthenticated -> 401', r.status === 401, r.status);
if (SECRET) {
  const c = `boq_auth_token=${await sign(user)}`;
  for (const p of ['/uploads/..%2F..%2Fpackage.json', '/uploads/..%2F..%2F..%2Fboq%2Fpackage.json', '/uploads/%2e%2e%2fpackage.json', '/uploads/..%2fnext.config.js']) {
    r = await req(p, { headers: { cookie: c } });
    ok(`UPLOADS traversal ${p} -> 404`, r.status === 404, r.status);
  }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
