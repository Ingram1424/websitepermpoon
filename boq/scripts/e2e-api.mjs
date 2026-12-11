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
  ok('FONT css declares TH Sarabun PSK @font-face', /@font-face\{[^}]*TH Sarabun PSK/.test(all.replace(/\s+/g, ' ').replace(/\s*([{}:;,])\s*/g, '$1')) || all.includes('TH Sarabun PSK'), `css files=${css.length}`);
  ok('FONT body uses TH Sarabun PSK first', /font-family:\s*['"]?TH Sarabun PSK/.test(all) || all.includes("--font-main:'TH Sarabun PSK'") || all.includes('--font-main: "TH Sarabun PSK"') || /TH Sarabun PSK['"]?,\s*['"]?Sarabun/.test(all));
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

// ---------- Users & 6-role permissions matrix
r = await admin.call('POST', '/api/documents', {
  ...docBody,
  documentType: 'BOQ',
  title: 'ZZ-E2E BOQ งานระบบ',
  overheadRate: 10,
});
const boqDoc = r.json?.document;
ok('DOC create BOQ with profit rate', r.status === 200 && boqDoc?.id, JSON.stringify(r.json).slice(0, 160));

r = await admin.call('POST', '/api/customers', { name: 'ZZ-E2E ลูกค้านอกขอบเขต' });
const otherCust = r.json?.customer;
r = await admin.call('POST', '/api/projects', { name: 'ZZ-E2E โครงการนอกขอบเขต', customerId: otherCust?.id });
const otherProj = r.json?.project;
r = await admin.call('POST', '/api/documents', {
  ...docBody,
  documentType: 'BOQ',
  customerId: otherCust?.id,
  projectId: otherProj?.id,
  customerName: otherCust?.name,
  title: 'ZZ-E2E BOQ นอกขอบเขต',
});
const otherBoqDoc = r.json?.document;
ok('DOC create out-of-scope BOQ', r.status === 200 && otherBoqDoc?.id, r.status);

r = await admin.call('POST', '/api/users', { username: 'zz_ac', email: 'zz_ac@test.invalid', name: 'ZZ Accounting', password: 'short1', role: 'accounting' });
ok('USER weak password rejected', r.status === 400, r.status);

const rolePw = 'Role-pass-2026x';
const createRoleUser = async (username, name, role, extra = {}) => {
  const res = await admin.call('POST', '/api/users', { username, email: `${username}@test.invalid`, name, password: rolePw, role, ...extra });
  ok(`USER create ${role}`, res.status === 200 && res.json?.user?.role === role, `${res.status} ${JSON.stringify(res.json)}`);
  const sess = new Session();
  const lres = await sess.call('POST', '/api/auth/login', { username, password: rolePw });
  ok(`USER ${role} can login`, lres.status === 200, lres.status);
  return { user: res.json?.user, sess };
};

const { user: acUser, sess: ac } = await createRoleUser('zz_ac', 'ZZ Accounting', 'accounting');
const { user: pmUser, sess: pm } = await createRoleUser('zz_pm', 'ZZ PM', 'pm');
const { user: peUser, sess: pe } = await createRoleUser('zz_pe', 'ZZ PE', 'pe');
const { user: techUser, sess: tech } = await createRoleUser('zz_tech', 'ZZ Tech', 'tech');
const { user: custUser, sess: custSess } = await createRoleUser('zz_customer', 'ZZ Customer', 'customer', { customerId: cust?.id });

// Assign PE & Tech to `proj` via PM!
r = await pm.call('PUT', `/api/projects/${proj?.id}/members`, { memberIds: [peUser?.id, techUser?.id] });
ok('ROLE PM can assign PE & Tech to project', r.status === 200 && (r.json?.memberIds || []).length === 2, JSON.stringify(r.json));

// 1. Accounting (AC): all projects, can manage docs, sees costs + profit, cannot manage projects/users/settings
r = await ac.call('GET', `/api/documents/${boqDoc?.id}`);
const acRev = r.json?.document?.revisions?.[0];
ok('ROLE AC can read BOQ costs and profit', r.status === 200 && typeof acRev?.grandTotal === 'number' && typeof acRev?.overheadAmount === 'number' && !r.json?.document?.profitHidden, `${r.status}`);
r = await ac.call('POST', '/api/documents', { ...docBody, title: 'ZZ-E2E AC-created quotation' });
const acDoc = r.json?.document;
ok('ROLE AC can create document', r.status === 200 && acDoc?.id, `${r.status} ${JSON.stringify(r.json).slice(0, 160)}`);
r = await ac.call('POST', `/api/documents/${acDoc?.id}/revisions`, { revisionReason: 'AC revision', categories: [{ name: '1. งานประปา', items }] });
ok('ROLE AC can create revision', r.status === 200 || r.status === 201, r.status);
r = await ac.call('GET', `/api/documents/${acDoc?.id}/compare`);
ok('ROLE AC can compare revisions', r.status === 200, r.status);
r = await ac.call('GET', `/documents/${acDoc?.id}/print`);
ok('ROLE AC can open printable document', r.status === 200, r.status);
r = await ac.call('GET', `/api/documents/${acDoc?.id}`);
r = await ac.call('PUT', `/api/documents/${acDoc?.id}`, { title: 'ZZ-E2E AC-edited quotation', expectedVersion: r.json?.document?.version });
ok('ROLE AC can edit saved document', r.status === 200, r.status);
r = await ac.call('POST', '/api/projects', { name: 'ZZ-E2E AC forbidden proj' });
ok('ROLE AC cannot create project', r.status === 403, r.status);
r = await ac.call('POST', '/api/customers', { name: 'ZZ-E2E AC forbidden cust' });
ok('ROLE AC cannot create customer', r.status === 403, r.status);
r = await ac.call('GET', '/api/users');
ok('ROLE AC cannot list users', r.status === 403, r.status);
r = await ac.call('PUT', '/api/settings', { companyNameTh: 'hacked' });
ok('ROLE AC cannot change company settings', r.status === 403, r.status);
r = await ac.call('GET', '/api/backup');
ok('ROLE AC cannot download backup', r.status === 403, r.status);

// 2. PM: all projects, can manage projects/customers & non-admin users, sees costs (NO profit), cannot manage docs/settings/passwords
r = await pm.call('GET', `/api/documents/${boqDoc?.id}`);
const pmRev = r.json?.document?.revisions?.[0];
ok('ROLE PM sees costs but NOT profit', r.status === 200 && typeof pmRev?.grandTotal === 'number' && !('overheadAmount' in pmRev) && r.json?.document?.profitHidden === true, JSON.stringify(pmRev).slice(0, 180));
r = await pm.call('POST', '/api/documents', { ...docBody, title: 'ZZ-E2E PM forbidden doc' });
ok('ROLE PM cannot create document', r.status === 403, r.status);
r = await pm.call('POST', '/api/customers', { name: 'ZZ-E2E PM customer' });
const pmCustomer = r.json?.customer;
ok('ROLE PM can add customer', r.status === 200 && pmCustomer?.id, r.status);
r = await pm.call('PUT', '/api/customers', { id: pmCustomer?.id, name: 'ZZ-E2E PM customer edited' });
ok('ROLE PM can edit customer', r.status === 200, r.status);
r = await pm.call('DELETE', `/api/customers?id=${pmCustomer?.id}`);
ok('ROLE PM can delete customer', r.status === 200, r.status);
r = await pm.call('GET', '/api/users');
ok('ROLE PM can list users without vault password access', r.status === 200 && (r.json?.users || []).every((u) => !u.hasStoredPassword), r.status);
r = await pm.call('POST', '/api/users', { username: 'zz_pm_adm', email: 'zz_pm_adm@test.invalid', name: 'x', password: rolePw, role: 'admin' });
ok('ROLE PM cannot create admin account', r.status === 403, r.status);
r = await pm.call('PUT', '/api/users', { id: adminUserId, role: 'pe' });
ok('ROLE PM cannot modify admin account', r.status === 403, r.status);
r = await pm.call('GET', `/api/users/${acUser?.id}/password`);
ok('ROLE PM cannot reveal user password', r.status === 403, r.status);
r = await pm.call('PUT', '/api/settings', { companyNameTh: 'hacked' });
ok('ROLE PM cannot change company settings', r.status === 403, r.status);

// 3. PE: assigned projects only, sees PO + BOQ + costs (NO profit)
r = await pe.call('GET', `/api/projects/${otherProj?.id}`);
ok('ROLE PE cannot see unassigned project', r.status === 404, r.status);
r = await pe.call('GET', `/api/documents/${otherBoqDoc?.id}`);
ok('ROLE PE cannot see unassigned BOQ', r.status === 404, r.status);
r = await pe.call('GET', `/api/documents/${doc?.id}`);
ok('ROLE PE can see Quotation on assigned project', r.status === 200, r.status);
r = await pe.call('GET', `/api/documents/${boqDoc?.id}`);
const peRev = r.json?.document?.revisions?.[0];
ok('ROLE PE sees costs but NOT profit on assigned BOQ', r.status === 200 && typeof peRev?.grandTotal === 'number' && !('overheadAmount' in peRev), r.status);

// 4. Tech: assigned projects only, sees BOQ only (NO Quotation/PO, NO costs, NO profit)
r = await tech.call('GET', `/api/projects/${otherProj?.id}`);
ok('ROLE Tech cannot see unassigned project', r.status === 404, r.status);
r = await tech.call('GET', `/api/documents/${doc?.id}`);
ok('ROLE Tech cannot see Quotation/PO', r.status === 404, r.status);
r = await tech.call('GET', `/api/documents/${boqDoc?.id}`);
const techRev = r.json?.document?.revisions?.[0];
ok('ROLE Tech sees assigned BOQ with ALL costs/profit redacted', r.status === 200 && r.json?.document?.financialsHidden === true && !('grandTotal' in techRev) && !JSON.stringify(techRev).includes('materialPrice'), r.status);

// 5. Customer: own customer projects only, sees BOQ only (NO Quotation/PO, NO costs, NO profit)
r = await custSess.call('GET', `/api/projects/${proj?.id}`);
ok('ROLE Customer sees own customer project', r.status === 200, r.status);
r = await custSess.call('GET', `/api/projects/${otherProj?.id}`);
ok('ROLE Customer cannot see other customer project', r.status === 404, r.status);
r = await custSess.call('GET', `/api/documents/${doc?.id}`);
ok('ROLE Customer cannot see Quotation/PO', r.status === 404, r.status);
r = await custSess.call('GET', `/api/documents/${boqDoc?.id}`);
const custRev = r.json?.document?.revisions?.[0];
ok('ROLE Customer sees own BOQ with ALL costs/profit redacted', r.status === 200 && r.json?.document?.financialsHidden === true && !('grandTotal' in custRev), r.status);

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
const listedUser = (r.json?.users || []).find((u) => u.id === acUser?.id);
ok('ADMIN user list excludes password hashes', r.status === 200 && listedUser && !('passwordHash' in listedUser) && !('encryptedPassword' in listedUser) && !('password' in listedUser), r.status);
r = await admin.call('GET', `/api/users/${acUser?.id}/password`);
ok('ADMIN can reveal initial AC password via vault endpoint', r.status === 200 && r.json?.password === rolePw, JSON.stringify(r.json));
const resetPw = 'Admin-reset-2026x';
r = await admin.call('PUT', '/api/users', { id: acUser?.id, password: resetPw });
ok('ADMIN can reset user password', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 100)}`);
r = await admin.call('GET', `/api/users/${acUser?.id}/password`);
ok('ADMIN can reveal updated user password via vault endpoint', r.status === 200 && r.json?.password === resetPw, JSON.stringify(r.json));
const resetSession = new Session();
r = await resetSession.call('POST', '/api/auth/login', { username: 'zz_ac', password: resetPw });
ok('ADMIN password reset permits new password login', r.status === 200, r.status);
r = await resetSession.call('PUT', '/api/users', { id: acUser?.id, name: 'ZZ Accounting updated', password: 'Ac-updated-2026x', currentPassword: 'wrong-password-1' });
ok('USER self password change requires correct current password', r.status === 400, r.status);
r = await resetSession.call('PUT', '/api/users', { id: acUser?.id, name: 'ZZ Accounting updated', password: 'Ac-updated-2026x', currentPassword: resetPw });
ok('USER self password change succeeds with current password', r.status === 200, `${r.status} ${JSON.stringify(r.json).slice(0, 100)}`);

r = await admin.call('GET', '/api/dashboard/stats');
const allStats = r.json?.stats;
const breakdown = r.json?.staffBreakdown || [];
r = await admin.call('GET', `/api/dashboard/stats?user=${acUser?.id}`);
ok('DASHBOARD Admin can filter document counts and totals by employee', r.status === 200 && r.json?.stats?.total === 1 && r.json?.stats?.total < allStats?.total && typeof r.json?.stats?.totalAmount === 'number' && breakdown.some((b) => b.userId === acUser?.id), JSON.stringify({ stats: r.json?.stats, breakdownCount: breakdown.length }));

const disposablePw = 'Disposable-2026x';
r = await pm.call('POST', '/api/users', { username: 'zz_disposable', email: 'zz_disposable@test.invalid', name: 'ZZ Disposable', password: disposablePw, role: 'tech' });
const disposableUser = r.json?.user;
ok('ROLE PM can create non-admin user', r.status === 200 && disposableUser?.id, r.status);
r = await ac.call('DELETE', '/api/users', { id: disposableUser?.id });
ok('ROLE AC cannot delete user', r.status === 403, r.status);
r = await pm.call('DELETE', '/api/users', { id: disposableUser?.id });
ok('ROLE PM can delete unreferenced non-admin account', r.status === 200 && r.json?.success, `${r.status} ${JSON.stringify(r.json)}`);
r = await admin.call('DELETE', '/api/users', { id: acUser?.id });
ok('ADMIN cannot delete account with document history', r.status === 409, `${r.status} ${JSON.stringify(r.json)}`);
r = await admin.call('DELETE', '/api/users', { id: adminUserId });
ok('ADMIN cannot delete own account', r.status === 400, r.status);

// ---------- Backup content & restore
r = await pm.call('POST', '/api/backup', { data: {} });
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
