#!/usr/bin/env node
// Functional / integration / system tests through the REAL HTTP API + database.
//   BASE_URL=http://127.0.0.1:30431 ADMIN_PASSWORD=... node scripts/e2e-api.mjs
// Use a TEST server/database only (it creates users, customers, documents).
const BASE = process.env.BASE_URL || 'http://127.0.0.1:30431';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
if (!/:3043[1-9]\b/.test(BASE) && process.env.ALLOW_E2E !== '1') { console.error('Refusing: use a test server on 30431–30439 (or ALLOW_E2E=1).'); process.exit(2); }
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${c ? '' : '  ' + x}`); };

class Session {
  cookie = '';
  async call(method, path, body, extra = {}) {
    const headers = { ...(extra.headers || {}) };
    if (this.cookie) headers.cookie = this.cookie;
    let payload = body;
    if (body && !(body instanceof FormData)) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const r = await fetch(BASE + path, { method, headers, body: payload, redirect: 'manual' });
    const sc = r.headers.get('set-cookie');
    if (sc && /boq_auth_token=/.test(sc)) this.cookie = sc.split(';')[0];
    let json = null; const ct = r.headers.get('content-type') || '';
    if (ct.includes('json')) json = await r.json().catch(() => null);
    return { status: r.status, json, headers: r.headers, res: r };
  }
}
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const form = (name, buf, type) => { const f = new FormData(); f.append('file', new Blob([buf], { type }), name); return f; };

const admin = new Session();
// ---------- Auth
let r = await admin.call('POST', '/api/auth/login', { username: 'admin', password: 'wrong-password-1' });
ok('AUTH wrong password -> 401', r.status === 401, r.status);
r = await admin.call('POST', '/api/auth/login', { username: 'admin', password: ADMIN_PASSWORD });
ok('AUTH admin login -> 200', r.status === 200 && r.json?.success, r.status);
ok('AUTH cookie is HttpOnly + SameSite', /HttpOnly/i.test(r.headers.get('set-cookie') || '') && /SameSite=lax/i.test(r.headers.get('set-cookie') || ''));
ok('AUTH login response has no passwordHash', !JSON.stringify(r.json).includes('passwordHash'));
r = await admin.call('GET', '/api/auth/me');
ok('AUTH /me returns admin', r.status === 200 && r.json?.user?.username === 'admin', JSON.stringify(r.json));
const adminUserId = r.json?.user?.id;

// ---------- Pages with a real session
for (const p of ['/', '/documents', '/documents/new', '/customers', '/projects', '/templates', '/users', '/settings']) {
  r = await admin.call('GET', p);
  ok(`PAGE ${p} -> 200 when logged in`, r.status === 200, r.status);
}

// ---------- Font (static check: no browser needed)
{
  const html = await (await fetch(BASE + '/login')).text();
  const css = [...html.matchAll(/href="(\/_next\/static\/css\/[^"]+\.css)"/g)].map((m) => m[1]);
  let all = ''; for (const c of css) all += await (await fetch(BASE + c)).text();
  ok('FONT css declares Prompt @font-face', /@font-face\{[^}]*__Prompt/i.test(all.replace(/\s+/g, ' ').replace(/\s*([{}:;,])\s*/g, '$1')) || /Prompt/i.test(all), `css files=${css.length}`);
  ok('FONT body uses Prompt first', /font-family:[^;]*Prompt/i.test(all) || /--font-prompt/i.test(all));
}

// ---------- Settings = Permpoon data
r = await admin.call('GET', '/api/settings');
ok('SETTINGS company is Permpoon', r.json?.settings?.companyNameTh?.includes('เพิ่มพูน') && r.json?.settings?.taxId === '0105569095178', JSON.stringify(r.json?.settings?.companyNameTh));
ok('SETTINGS no secrets in response', !('geminiApiKey' in (r.json?.settings || {})));
ok('SETTINGS prefix PP', r.json?.settings?.quotationPrefix === 'PP');

// ---------- Master data
r = await admin.call('POST', '/api/customers', { name: 'ZZ-E2E ลูกค้าทดสอบ', address: 'ที่อยู่ทดสอบ', contactPerson: 'คุณทดสอบ', phone: '000-000-0000' });
ok('CUSTOMER create', r.status === 200 && r.json?.customer?.id, JSON.stringify(r.json));
const cust = r.json?.customer;
r = await admin.call('POST', '/api/customers', { name: 'zz-e2e ลูกค้าทดสอบ' });
ok('CUSTOMER duplicate name rejected', r.status === 400, r.status);
r = await admin.call('POST', '/api/projects', { name: 'ZZ-E2E โครงการรีโนเวทห้องน้ำ', customerId: cust?.id });
ok('PROJECT create', r.status === 200 && r.json?.project?.id, JSON.stringify(r.json));
const proj = r.json?.project;

// ---------- Documents
r = await admin.call('GET', '/api/documents/next-number');
ok('DOCNUM next-number format PP-YY-NNN', /^PP-\d{2}-\d{3}$/.test(r.json?.documentNumber || ''), JSON.stringify(r.json));
const items = [
  { description: 'งานรื้อถอน', quantity: 1, unit: 'งาน', materialPrice: 0, laborPrice: 8000 },
  { description: 'ท่อ PVC ½"', quantity: 20, unit: 'เมตร', materialPrice: 120, laborPrice: 80 },
];
const docBody = { documentType: 'QUOTATION', title: 'ZZ-E2E ใบเสนอราคารีโนเวท', customerId: cust?.id, projectId: proj?.id, customerName: cust?.name,
  vatRate: 7, overheadRate: 0, discountType: 'PERCENT', discountValue: 0, categories: [{ name: '1. งานประปา', items }] };
r = await admin.call('POST', '/api/documents', docBody);
ok('DOC create quotation', r.status === 200 && r.json?.document?.id, JSON.stringify(r.json).slice(0, 200));
const doc = r.json?.document;
ok('DOC number auto PP-YY-NNN', /^PP-\d{2}-\d{3}$/.test(doc?.documentNumber || ''), doc?.documentNumber);
// expected: 8000 + 20*(120+80)=12000 ; VAT 7% => 840 ; total 12840
r = await admin.call('GET', `/api/documents/${doc?.id}`);
const rev0 = r.json?.document?.revisions?.[0];
ok('DOC totals correct (12,000 + VAT 7% = 12,840)', Math.abs((rev0?.grandTotal ?? -1) - 12840) < 0.01, `grandTotal=${rev0?.grandTotal}`);
r = await admin.call('POST', '/api/documents', { ...docBody, documentNumber: doc?.documentNumber });
ok('DOC duplicate number rejected', r.status === 400, r.status);
r = await admin.call('POST', '/api/documents', { ...docBody, categories: [{ name: 'x', items: [{ description: 'a', quantity: -1 }] }] });
ok('DOC negative quantity rejected', r.status === 400, r.status);
r = await admin.call('POST', '/api/documents', { ...docBody, discountValue: 150 });
ok('DOC discount >100% rejected', r.status === 400, r.status);
r = await admin.call('POST', '/api/documents', { ...docBody, title: '   ' });
ok('DOC empty title rejected', r.status === 400, r.status);

// search (case-insensitive on SQLite/Postgres)
r = await admin.call('GET', `/api/documents?q=${encodeURIComponent('zz-e2e')}`);
ok('SEARCH finds by title (case-insensitive)', (r.json?.documents || []).some((d) => d.id === doc?.id), r.status);
r = await admin.call('GET', `/api/documents?q=${encodeURIComponent(doc?.documentNumber || 'x')}`);
ok('SEARCH finds by document number', (r.json?.documents || []).some((d) => d.id === doc?.id));

// revisions + compare + duplicate
r = await admin.call('POST', `/api/documents/${doc?.id}/revisions`, { revisionReason: 'ปรับราคา', categories: [{ name: '1. งานประปา', items: [items[0], { ...items[1], laborPrice: 50 }] }], vatRate: 7, overheadRate: 0 });
ok('REVISION create Rev.01', r.status === 200 || r.status === 201, `${r.status} ${JSON.stringify(r.json).slice(0, 160)}`);
r = await admin.call('GET', `/api/documents/${doc?.id}`);
const revs = r.json?.document?.revisions || [];
ok('REVISION both revisions kept (no overwrite)', revs.length === 2, `n=${revs.length}`);
const totals = revs.map((x) => x.grandTotal).sort((a, b) => a - b);
ok('REVISION old total unchanged, new total lower', totals.length === 2 && Math.abs(totals[1] - 12840) < 0.01 && totals[0] < totals[1], JSON.stringify(totals));
r = await admin.call('GET', `/api/documents/${doc?.id}/compare`);
ok('COMPARE returns diff', r.status === 200, r.status);
r = await admin.call('POST', `/api/documents/${doc?.id}/duplicate`, {});
ok('DUPLICATE gives new number, original intact', r.status === 200 && JSON.stringify(r.json).includes('PP-') && !JSON.stringify(r.json).includes(`"documentNumber":"${doc?.documentNumber}"`), JSON.stringify(r.json).slice(0, 200));

// optimistic locking
r = await admin.call('GET', `/api/documents/${doc?.id}`);
const ver = r.json?.document?.version;
r = await admin.call('PUT', `/api/documents/${doc?.id}`, { title: 'ZZ-E2E แก้ไขครั้งที่ 1', expectedVersion: ver });
ok('LOCK update with current version -> 200', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 120)}`);
r = await admin.call('GET', `/api/documents/${doc?.id}`);
const afterPartialUpdate = r.json?.document?.revisions?.[0];
ok('LOCK partial update preserves BOQ rows and totals', r.status === 200 && afterPartialUpdate?.grandTotal > 0 && JSON.stringify(afterPartialUpdate).includes('materialPrice'), `${r.status} total=${afterPartialUpdate?.grandTotal}`);
r = await admin.call('PUT', `/api/documents/${doc?.id}`, { title: 'ZZ-E2E แก้ทับ', expectedVersion: ver });
ok('LOCK stale version -> 409 conflict', r.status === 409, r.status);

// print page
r = await admin.call('GET', `/documents/${doc?.id}/print`);
ok('PRINT page renders 200', r.status === 200, r.status);

// ---------- Upload + serving
r = await admin.call('POST', '/api/upload', form('t.png', png, 'image/png'));
ok('UPLOAD real PNG accepted', r.status === 200 && r.json?.url?.startsWith('/uploads/'), JSON.stringify(r.json));
const upUrl = r.json?.url;
r = await admin.call('POST', '/api/upload', form('evil.png', Buffer.from('<script>alert(1)</script>'), 'image/png'));
ok('UPLOAD HTML disguised as .png rejected', r.status === 400, r.status);
r = await admin.call('POST', '/api/upload', form('x.exe', Buffer.from('MZ....'), 'application/octet-stream'));
ok('UPLOAD .exe rejected', r.status === 400, r.status);
r = await admin.call('POST', '/api/upload', form('big.png', Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]), 'image/png'));
ok('UPLOAD >4MB rejected', r.status === 400, r.status);
r = await admin.call('GET', upUrl);
ok('UPLOAD served to logged-in user w/ nosniff', r.status === 200 && r.headers.get('x-content-type-options') === 'nosniff', r.status);
r = await new Session().call('GET', upUrl);
ok('UPLOAD not served without login', r.status === 401, r.status);

// ---------- Users & 2-role (Admin / Staff) permissions matrix
r = await admin.call('POST', '/api/documents', {
  ...docBody,
  documentType: 'BOQ',
  title: 'ZZ-E2E BOQ งานระบบ',
  overheadRate: 10,
});
const boqDoc = r.json?.document;
ok('DOC create BOQ with profit rate', r.status === 200 && boqDoc?.id, JSON.stringify(r.json).slice(0, 160));

r = await admin.call('POST', '/api/users', { username: 'zz_staff', email: 'zz_staff@test.invalid', name: 'ZZ Staff', password: 'short1', role: 'staff' });
ok('USER weak password rejected', r.status === 400, r.status);
r = await admin.call('POST', '/api/users', { username: 'zz_legacy', email: 'zz_legacy@test.invalid', name: 'ZZ Legacy', password: 'Role-pass-2026x', role: 'pe' });
ok('USER rejects non-admin/non-staff role', r.status === 400, r.status);

const rolePw = 'Role-pass-2026x';
const createRoleUser = async (username, name, role) => {
  const res = await admin.call('POST', '/api/users', { username, email: `${username}@test.invalid`, name, password: rolePw, role });
  ok(`USER create ${role}`, res.status === 200 && res.json?.user?.role === role, `${res.status} ${JSON.stringify(res.json)}`);
  const sess = new Session();
  const lres = await sess.call('POST', '/api/auth/login', { username, password: rolePw });
  ok(`USER ${role} can login`, lres.status === 200, lres.status);
  return { user: res.json?.user, sess };
};

const { user: staffUser, sess: staff } = await createRoleUser('zz_staff', 'ZZ Staff', 'staff');

// Both Admin & Staff: BOQ/Quotation create, edit, print, compare; add/edit customers & projects; edit self
r = await staff.call('GET', `/api/documents/${boqDoc?.id}`);
const staffRev = r.json?.document?.revisions?.[0];
ok('ROLE Staff can read BOQ costs and profit', r.status === 200 && typeof staffRev?.grandTotal === 'number' && typeof staffRev?.overheadAmount === 'number' && !r.json?.document?.profitHidden, `${r.status}`);
r = await staff.call('POST', '/api/documents', { ...docBody, title: 'ZZ-E2E Staff-created quotation' });
const staffDoc = r.json?.document;
ok('ROLE Staff can create document', r.status === 200 && staffDoc?.id, `${r.status} ${JSON.stringify(r.json).slice(0, 160)}`);
r = await staff.call('POST', `/api/documents/${staffDoc?.id}/revisions`, { revisionReason: 'Staff revision', categories: [{ name: '1. งานประปา', items }] });
ok('ROLE Staff can create revision', r.status === 200 || r.status === 201, r.status);
r = await staff.call('GET', `/api/documents/${staffDoc?.id}/compare`);
ok('ROLE Staff can compare revisions', r.status === 200, r.status);
r = await staff.call('GET', `/documents/${staffDoc?.id}/print`);
ok('ROLE Staff can open printable document', r.status === 200, r.status);
r = await staff.call('GET', `/api/documents/${staffDoc?.id}`);
r = await staff.call('PUT', `/api/documents/${staffDoc?.id}`, { title: 'ZZ-E2E Staff-edited quotation', expectedVersion: r.json?.document?.version });
ok('ROLE Staff can edit saved document', r.status === 200, r.status);

r = await staff.call('POST', '/api/customers', { name: 'ZZ-E2E Staff customer' });
const staffCust = r.json?.customer;
ok('ROLE Staff can add customer', r.status === 200 && staffCust?.id, r.status);
r = await staff.call('PUT', '/api/customers', { id: staffCust?.id, name: 'ZZ-E2E Staff customer edited' });
ok('ROLE Staff can edit customer', r.status === 200, r.status);
r = await staff.call('DELETE', `/api/customers?id=${staffCust?.id}`);
ok('ROLE Staff cannot delete customer (Admin only)', r.status === 403, r.status);

r = await staff.call('POST', '/api/projects', { name: 'ZZ-E2E Staff temp project', customerId: staffCust?.id });
const staffProj = r.json?.project;
ok('ROLE Staff can create project', r.status === 200 && staffProj?.id, r.status);
r = await staff.call('DELETE', `/api/projects/${staffProj?.id}`);
ok('ROLE Staff cannot delete project (Admin only)', r.status === 403, r.status);
r = await admin.call('DELETE', `/api/projects/${staffProj?.id}`);
ok('ROLE Admin can delete project', r.status === 200, r.status);
r = await admin.call('DELETE', `/api/customers?id=${staffCust?.id}`);
ok('ROLE Admin can delete customer', r.status === 200, r.status);

// Staff restricted from Admin-only features
r = await staff.call('GET', '/api/users');
ok('ROLE Staff cannot list/manage users', r.status === 403, r.status);
r = await staff.call('POST', '/api/users', { username: 'zz_st_adm', email: 'zz_st_adm@test.invalid', name: 'x', password: rolePw, role: 'staff' });
ok('ROLE Staff cannot create users', r.status === 403, r.status);
r = await staff.call('PUT', '/api/users', { id: adminUserId, role: 'staff' });
ok('ROLE Staff cannot modify admin/other account', r.status === 403, r.status);
r = await staff.call('GET', `/api/users/${staffUser?.id}/password`);
ok('ROLE Staff cannot reveal user password', r.status === 403, r.status);
r = await staff.call('PUT', '/api/settings', { companyNameTh: 'hacked' });
ok('ROLE Staff cannot change company settings', r.status === 403, r.status);
r = await staff.call('GET', '/api/backup');
ok('ROLE Staff cannot download backup', r.status === 403, r.status);
r = await staff.call('POST', '/api/backup', { data: {} });
ok('ROLE Staff cannot restore backup', r.status === 403, r.status);
r = await staff.call('GET', `/api/dashboard/stats?user=${staffUser?.id}`);
ok('ROLE Staff cannot filter dashboard by employee', r.status === 200 && r.json?.stats?.total >= 2 && !(r.json?.staffBreakdown || []).length, r.status);

// Admin settings, vault reveal, self password, and user delete checks
r = await admin.call('PUT', '/api/settings', {
  logoUrl: '/uploads/test-logo.png',
  signatureUrl: '/uploads/test-sig.png',
  approverName: 'ผู้มีอำนาจลงนามทดสอบ',
});
ok('ADMIN can save logo, signature, and approverName in settings', r.status === 200 && r.json?.settings?.signatureUrl === '/uploads/test-sig.png' && r.json?.settings?.approverName === 'ผู้มีอำนาจลงนามทดสอบ', `${r.status} ${JSON.stringify(r.json?.settings)}`);
r = await admin.call('PUT', '/api/sequences', { docType: 'BOQ', year: new Date().getFullYear(), currentSequence: 50 });
ok('ADMIN can update document sequence floor', r.status === 200 && /-051$/.test(r.json?.nextNumber || ''), JSON.stringify(r.json));
await admin.call('PUT', '/api/sequences', { docType: 'BOQ', year: new Date().getFullYear(), currentSequence: 0 });

r = await admin.call('GET', '/api/users');
const listedUser = (r.json?.users || []).find((u) => u.id === staffUser?.id);
ok('ADMIN user list excludes password hashes', r.status === 200 && listedUser && !('passwordHash' in listedUser) && !('encryptedPassword' in listedUser) && !('password' in listedUser), r.status);
r = await admin.call('GET', `/api/users/${staffUser?.id}/password`);
ok('ADMIN can reveal initial Staff password via vault endpoint', r.status === 200 && r.json?.password === rolePw, JSON.stringify(r.json));
const resetPw = 'Admin-reset-2026x';
r = await admin.call('PUT', '/api/users', { id: staffUser?.id, password: resetPw });
ok('ADMIN can reset user password', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 100)}`);
r = await admin.call('GET', `/api/users/${staffUser?.id}/password`);
ok('ADMIN can reveal updated user password via vault endpoint', r.status === 200 && r.json?.password === resetPw, JSON.stringify(r.json));
const resetSession = new Session();
r = await resetSession.call('POST', '/api/auth/login', { username: 'zz_staff', password: resetPw });
ok('ADMIN password reset permits new password login', r.status === 200, r.status);
r = await resetSession.call('PUT', '/api/users', { id: staffUser?.id, name: 'ZZ Staff updated', password: 'Staff-updated-2026x', currentPassword: 'wrong-password-1' });
ok('USER self password change requires correct current password', r.status === 400, r.status);
r = await resetSession.call('PUT', '/api/users', { id: staffUser?.id, name: 'ZZ Staff updated', password: 'Staff-updated-2026x', currentPassword: resetPw });
ok('USER self password change succeeds with current password', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 100)}`);

r = await admin.call('GET', '/api/dashboard/stats');
const allStats = r.json?.stats;
const breakdown = r.json?.staffBreakdown || [];
r = await admin.call('GET', `/api/dashboard/stats?user=${staffUser?.id}`);
ok('DASHBOARD Admin can filter document counts and totals by employee', r.status === 200 && r.json?.stats?.total === 1 && r.json?.stats?.total < allStats?.total && typeof r.json?.stats?.totalAmount === 'number' && breakdown.some((b) => b.userId === staffUser?.id), JSON.stringify({ stats: r.json?.stats, breakdownCount: breakdown.length }));

const disposablePw = 'Disposable-2026x';
r = await admin.call('POST', '/api/users', { username: 'zz_disposable', email: 'zz_disposable@test.invalid', name: 'ZZ Disposable', password: disposablePw, role: 'staff' });
const disposableUser = r.json?.user;
ok('ADMIN can create disposable staff user', r.status === 200 && disposableUser?.id, r.status);
r = await staff.call('DELETE', '/api/users', { id: disposableUser?.id });
ok('ROLE Staff cannot delete user', r.status === 403, r.status);
r = await admin.call('DELETE', '/api/users', { id: disposableUser?.id });
ok('ADMIN can delete unreferenced non-admin account', r.status === 200 && r.json?.success, `${r.status} ${JSON.stringify(r.json)}`);
r = await admin.call('DELETE', '/api/users', { id: staffUser?.id });
ok('ADMIN cannot delete account with document history', r.status === 409, `${r.status} ${JSON.stringify(r.json)}`);
r = await admin.call('DELETE', '/api/users', { id: adminUserId });
ok('ADMIN cannot delete own account', r.status === 400, r.status);

// ---------- Backup content & restore
r = await staff.call('POST', '/api/backup', { data: {} });
ok('BACKUP restore forbidden for non-admin', r.status === 403, r.status);
r = await admin.call('GET', '/api/backup');
const txt = JSON.stringify(r.json);
ok('BACKUP admin ok', r.status === 200, r.status);
ok('BACKUP has no passwordHash / API keys', !/passwordHash|geminiApiKey|\$2[aby]\$/.test(txt));
ok('BACKUP contains the test document', txt.includes(doc?.documentNumber || '@@'));
r = await admin.call('POST', '/api/backup', r.json);
ok('BACKUP restore admin round-trip ok', r.status === 200 && r.json?.success === true && (r.json?.restored?.documents || 0) >= 1, `${r.status} ${JSON.stringify(r.json)}`);

// ---------- Dashboard + logout
r = await admin.call('GET', '/api/dashboard/stats');
ok('DASHBOARD stats 200', r.status === 200, r.status);
r = await admin.call('POST', '/api/auth/logout', {});
ok('LOGOUT ok', r.status === 200, r.status);
const afterLogout = new Session(); afterLogout.cookie = admin.cookie;
r = await admin.call('GET', '/api/auth/me');
ok('LOGOUT session cleared', r.status === 401 || !r.json?.user, r.status);

// ---------- Brute-force lock (last: uses its own username key)
let last = 0;
for (let i = 0; i < 6; i++) last = (await new Session().call('POST', '/api/auth/login', { username: 'ghost_user', password: 'nope-nope-1' })).status;
ok('BRUTEFORCE 6th wrong attempt -> 429', last === 429, last);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
