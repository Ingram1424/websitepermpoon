// Unit tests for pure security helpers (no DB, no server).
import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePassword, loginBlockedFor, recordLoginFailure, recordLoginSuccess, _resetLoginLimiter } from '../src/lib/security.ts';
import {
  canDeleteProjects,
  canManageCompanySettings,
  canManageDocuments,
  canManageProjects,
  canManageUsers,
  canViewAllDocumentTypes,
  canViewAllProjects,
  canViewCosts,
  canViewProfit,
  isAdminRole,
  isRole,
} from '../src/lib/roles.ts';
import {
  MAX_ATTACHMENTS,
  getAttachmentKind,
  normalizeAttachmentFields,
  parseAttachments,
  sanitizeAttachmentUrl,
} from '../src/lib/attachmentUtils.ts';
import {
  sanitizeHexColor,
  parseBoqRowStyle,
  serializeBoqRowStyle,
  parseBoqTableStyle,
  serializeBoqTableStyle,
  resolveCellStyle,
} from '../src/lib/boqStyleUtils.ts';
import {
  APPROVED_LOCKED_STATUSES,
  DELETABLE_DOCUMENT_STATUSES,
  DELETE_LOCKED_STATUSES,
  canDeleteDocumentStatus,
  isDocumentApprovedLocked,
  formatPrintFilename,
  parseDocumentSequenceNumber,
} from '../src/lib/documentRules.ts';
import {
  parseSitePhotoConfig,
  serializeSitePhotoConfig,
  paginatePhotoSections,
  paginatePhotoConfig,
  boardPagesToConfig,
  autoDistributeBoardPages,
  computeAutoPageMap,
  normalizePhotosPerPage,
} from '../src/lib/photoUtils.ts';
import {
  getVisualLength,
  paginateBoqCategories,
} from '../src/lib/boqPagination.ts';

test('password policy', () => {
  assert.ok(validatePassword('short1'));            // too short
  assert.ok(validatePassword('onlyletterslong'));   // no digit
  assert.ok(validatePassword('12345678901'));       // no letter
  assert.ok(validatePassword('a1'.repeat(70)));     // too long
  assert.ok(validatePassword(undefined));
  assert.equal(validatePassword('Correct-horse-9'), null);
});

test('login limiter locks after 5 failures and resets on success', () => {
  _resetLoginLimiter();
  const k = '1.2.3.4|admin', t = 1_000_000;
  for (let i = 0; i < 4; i++) recordLoginFailure(k, t + i);
  assert.equal(loginBlockedFor(k, t + 10), 0);
  recordLoginFailure(k, t + 10);
  assert.ok(loginBlockedFor(k, t + 11) > 0);
  assert.equal(loginBlockedFor(k, t + 16 * 60 * 1000), 0); // lock expires
  _resetLoginLimiter();
  recordLoginFailure(k, t); recordLoginSuccess(k);
  for (let i = 0; i < 4; i++) recordLoginFailure(k, t + i);
  assert.equal(loginBlockedFor(k, t + 10), 0);
});

test('limiter is per key', () => {
  _resetLoginLimiter();
  for (let i = 0; i < 5; i++) recordLoginFailure('a|x', 5_000 + i);
  assert.ok(loginBlockedFor('a|x', 5_100) > 0);
  assert.equal(loginBlockedFor('b|x', 5_100), 0);
});

test('role permission matrix accepts admin/admin_project/staff and rejects legacy roles', () => {
  for (const r of ['admin', 'admin_project', 'staff']) {
    assert.equal(isRole(r), true);
  }
  assert.equal(isAdminRole('admin'), true);
  assert.equal(isAdminRole('admin_project'), true);
  assert.equal(isAdminRole('staff'), false);
  for (const legacy of ['pm', 'accounting', 'pe', 'tech', 'customer']) {
    assert.equal(isRole(legacy), false);
    assert.equal(isAdminRole(legacy), false);
  }
});

test('capability helpers grant admin_project identical permissions to admin', () => {
  // All roles: docs, print, compare, add/edit customers & projects, view costs/profit
  for (const r of ['admin', 'admin_project', 'staff']) {
    assert.equal(canManageDocuments(r), true);
    assert.equal(canManageProjects(r), true);
    assert.equal(canViewCosts(r), true);
    assert.equal(canViewProfit(r), true);
    assert.equal(canViewAllProjects(r), true);
    assert.equal(canViewAllDocumentTypes(r), true);
  }

  // Admin & Admin Project: manage users, company settings/vault/backup, delete project
  for (const r of ['admin', 'admin_project']) {
    assert.equal(canManageUsers(r), true);
    assert.equal(canManageCompanySettings(r), true);
    assert.equal(canDeleteProjects(r), true);
  }
  assert.equal(canManageUsers('staff'), false);
  assert.equal(canManageCompanySettings('staff'), false);
  assert.equal(canDeleteProjects('staff'), false);
});

test('attachmentUtils: sanitizes dangerous URLs, supports legacy single file, and caps at 20 files', () => {
  assert.equal(sanitizeAttachmentUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeAttachmentUrl('  JavaScript:void(0) '), null);
  assert.equal(sanitizeAttachmentUrl('data:text/html,<script>1</script>'), null);
  assert.equal(sanitizeAttachmentUrl('//evil.example/x.pdf'), null);
  assert.equal(sanitizeAttachmentUrl('/api/uploads/test.pdf'), '/api/uploads/test.pdf');
  assert.equal(sanitizeAttachmentUrl('https://boq.phoemphoon.com/a.png'), 'https://boq.phoemphoon.com/a.png');

  // Legacy single-file record renders as 1-file list
  const legacy = parseAttachments({
    attachmentsJson: null,
    attachmentUrl: '/uploads/old-contract.pdf',
    attachmentName: 'old-contract.pdf',
    attachmentSize: 2048,
  });
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0].url, '/uploads/old-contract.pdf');
  assert.equal(legacy[0].name, 'old-contract.pdf');

  // Dangerous links inside payload are stripped, max 20 kept, and index 0 syncs
  const many = [
    { url: 'javascript:alert(1)', name: 'xss.pdf', size: 100 },
    ...Array.from({ length: 25 }, (_, i) => ({
      url: `/uploads/f-${i + 1}.pdf`,
      name: `file-${i + 1}.pdf`,
      size: 1000 + i,
    })),
  ];
  const norm = normalizeAttachmentFields({ attachments: many });
  assert.equal(norm.attachmentUrl, '/uploads/f-1.pdf');
  assert.equal(norm.attachmentName, 'file-1.pdf');
  const parsed = parseAttachments(norm);
  assert.equal(parsed.length, MAX_ATTACHMENTS);
  assert.equal(parsed.some((x) => x.url.includes('javascript:')), false);

  // Removing file #1 promotes file #2 to first slot
  const afterDelete = normalizeAttachmentFields({ attachments: parsed.slice(1) });
  assert.equal(afterDelete.attachmentUrl, '/uploads/f-2.pdf');
  assert.equal(afterDelete.attachmentName, 'file-2.pdf');

  assert.equal(getAttachmentKind({ name: 'a.pdf', url: '/a.pdf' }), 'pdf');
  assert.equal(getAttachmentKind({ name: 'b.xlsx', url: '/b.xlsx' }), 'excel');
  assert.equal(getAttachmentKind({ name: 'c.docx', url: '/c.docx' }), 'word');
  assert.equal(getAttachmentKind({ name: 'd.png', url: '/d.png' }), 'image');
});

test('documentRules: formatPrintFilename, approved locks, and strict DRAFT/IN_PROGRESS delete policy', () => {
  assert.equal(formatPrintFilename('PP-69-001', 'งานทาสีอาคาร'), 'PP-69-001 งานทาสีอาคาร');
  assert.equal(formatPrintFilename('PP-69-002', 'งานซ่อม/เปลี่ยน: ประตู*ชั้น?2'), 'PP-69-002 งานซ่อม เปลี่ยน ประตู ชั้น 2');
  assert.equal(formatPrintFilename('', '   '), 'quotation');

  for (const s of APPROVED_LOCKED_STATUSES) {
    assert.equal(isDocumentApprovedLocked(s), true);
  }
  assert.equal(isDocumentApprovedLocked('approved'), true);
  assert.equal(isDocumentApprovedLocked('DRAFT'), false);
  assert.equal(isDocumentApprovedLocked('IN_PROGRESS'), false);
  assert.equal(isDocumentApprovedLocked(null), false);

  // Strict delete rule: ONLY DRAFT and IN_PROGRESS are deletable
  for (const s of DELETABLE_DOCUMENT_STATUSES) {
    assert.equal(canDeleteDocumentStatus(s), true);
  }
  assert.equal(canDeleteDocumentStatus('draft'), true);
  assert.equal(canDeleteDocumentStatus('in_progress'), true);
  for (const s of DELETE_LOCKED_STATUSES) {
    assert.equal(canDeleteDocumentStatus(s), false);
  }
  assert.equal(canDeleteDocumentStatus('PENDING_REVIEW'), false);
  assert.equal(canDeleteDocumentStatus('REJECTED'), false);
  assert.equal(canDeleteDocumentStatus('APPROVED'), false);
  assert.equal(canDeleteDocumentStatus(null), false);
});

test('boqStyleUtils: sanitizes hex colors and resolves cell over row overrides', () => {
  assert.equal(sanitizeHexColor('#abc'), '#AABBCC');
  assert.equal(sanitizeHexColor('#ff00aa'), '#FF00AA');
  assert.equal(sanitizeHexColor('red; background:url(x)'), undefined);
  assert.equal(sanitizeHexColor('not-a-color'), undefined);

  const rowJson = serializeBoqRowStyle({
    rowBg: '#fff2cc',
    rowText: '#002060',
    cellStyles: {
      total: { bg: '#e2efda', text: '#c00000' },
      description: { bg: 'bad-color' },
    },
  });
  assert.ok(rowJson);
  const parsed = parseBoqRowStyle(rowJson);
  assert.equal(parsed.rowBg, '#FFF2CC');
  assert.equal(parsed.rowText, '#002060');
  assert.deepEqual(resolveCellStyle(parsed, 'description'), { backgroundColor: '#FFF2CC', color: '#002060' });
  assert.deepEqual(resolveCellStyle(parsed, 'total'), { backgroundColor: '#E2EFDA', color: '#C00000' });
  assert.equal(serializeBoqRowStyle({}), null);

  const tableJson = serializeBoqTableStyle({ headerBg: '#107c41', headerText: '#fff' });
  assert.deepEqual(parseBoqTableStyle(tableJson), { headerBg: '#107C41', headerText: '#FFFFFF' });
  assert.equal(serializeBoqTableStyle({ headerBg: 'invalid' }), null);

  // rowKind: 'subitem' persists even without colors
  const subJson = serializeBoqRowStyle({ rowKind: 'subitem' });
  assert.equal(subJson, '{"rowKind":"subitem"}');
  assert.equal(parseBoqRowStyle(subJson).rowKind, 'subitem');
});

test('sequence: parseDocumentSequenceNumber extracts prefix, thaiYear2, ceYear, and seq', () => {
  assert.deepEqual(parseDocumentSequenceNumber('PP-69-001'), {
    prefix: 'PP',
    thaiYear2: '69',
    ceYear: 2026,
    seq: 1,
  });
  assert.deepEqual(parseDocumentSequenceNumber('QT-68-123'), {
    prefix: 'QT',
    thaiYear2: '68',
    ceYear: 2025,
    seq: 123,
  });
  assert.equal(parseDocumentSequenceNumber('INVALID'), null);
});

test('photoUtils: v2 config, legacy compatibility, custom perPage, explicit pageNumber, caption & originalUrl', () => {
  assert.equal(normalizePhotosPerPage(0), 4);
  assert.equal(normalizePhotosPerPage(5), 4);
  assert.equal(normalizePhotosPerPage(6), 6);
  assert.equal(normalizePhotosPerPage(8), 8);

  // Legacy flat array
  const legacyFlat = parseSitePhotoConfig(JSON.stringify(['/u/a.jpg', '/u/b.jpg']));
  assert.equal(legacyFlat.photosPerPage, 4);
  assert.equal(legacyFlat.sections.length, 1);
  assert.equal(legacyFlat.sections[0].photos[0].url, '/u/a.jpg');

  // Legacy v1 section array
  const legacySec = parseSitePhotoConfig(JSON.stringify([{ title: 'ชั้น 1', photos: ['/u/1.jpg'] }]));
  assert.equal(legacySec.sections[0].title, 'ชั้น 1');
  assert.equal(legacySec.sections[0].photos[0].url, '/u/1.jpg');

  // v2 round-trip with captions, originalUrl, and explicit page numbers
  const serialized = serializeSitePhotoConfig({
    photosPerPage: 2,
    sections: [
      {
        title: 'โซน A',
        photos: [
          { url: '/u/p1-drawn.jpg', originalUrl: '/u/p1.jpg', caption: 'จุดรั่วซึม', pageNumber: 2 },
          { url: '/u/p2.jpg', caption: 'หลังซ่อม' },
          { url: '/u/p3.jpg', caption: 'ภาพรวม' },
        ],
      },
    ],
  });
  assert.ok(serialized);
  const parsed = parseSitePhotoConfig(serialized);
  assert.equal(parsed.photosPerPage, 2);
  assert.equal(parsed.sections[0].photos[0].originalUrl, '/u/p1.jpg');
  assert.equal(parsed.sections[0].photos[0].caption, 'จุดรั่วซึม');
  assert.equal(parsed.sections[0].photos[0].pageNumber, 2);

  // Pagination respects explicit pageNumber and fills open slots with auto photos
  const pages = paginatePhotoSections(parsed.sections, parsed.photosPerPage);
  assert.equal(pages.length, 2);
  assert.equal(pages[0].pageNumber, 1);
  assert.deepEqual(pages[0].sections[0].photos.map((p) => p.url), ['/u/p2.jpg', '/u/p3.jpg']);
  assert.equal(pages[1].pageNumber, 2);
  assert.deepEqual(pages[1].sections[0].photos.map((p) => p.url), ['/u/p1-drawn.jpg']);

  // Auto page map matches pagination
  const autoMap = computeAutoPageMap(parsed.sections, parsed.photosPerPage);
  assert.equal(autoMap.get('0:0'), 2);
  assert.equal(autoMap.get('0:1'), 1);
  assert.equal(autoMap.get('0:2'), 1);

  // v3 A4 Photo Page Board: independent per-page layout + auto distribute
  const boardCfg = boardPagesToConfig([
    { id: 'page_1', title: 'หน้าปกสเปก', perPage: 1, photos: [{ url: '/u/spec.jpg', caption: 'แปลน' }] },
    { id: 'page_2', title: 'รูปหน้างาน', perPage: 4, photos: [{ url: '/u/1.jpg' }, { url: '/u/2.jpg' }, { url: '/u/3.jpg' }, { url: '/u/4.jpg' }] },
  ]);
  const v3Json = serializeSitePhotoConfig(boardCfg);
  assert.ok(v3Json);
  const v3Parsed = parseSitePhotoConfig(v3Json);
  assert.equal(v3Parsed.pages?.length, 2);
  assert.equal(v3Parsed.pages?.[0].perPage, 1);
  assert.equal(v3Parsed.pages?.[1].perPage, 4);

  const v3PrintPages = paginatePhotoConfig(v3Parsed);
  assert.equal(v3PrintPages.length, 2);
  assert.equal(v3PrintPages[0].perPage, 1);
  assert.equal(v3PrintPages[0].totalPhotos, 1);
  assert.equal(v3PrintPages[1].perPage, 4);
  assert.equal(v3PrintPages[1].totalPhotos, 4);

  const redistributed = autoDistributeBoardPages(v3Parsed.pages || [], 2);
  assert.equal(redistributed.length, 3);
  assert.deepEqual(redistributed.map((p) => p.photos.length), [2, 2, 1]);
  assert.equal(redistributed[0].perPage, 2);
});

test('boqPagination: ignores Thai combining marks and splits long BOQs cleanly without orphan headers', () => {
  // Thai text "ติดตั้ง" has 2 combining marks (ิ and ั and ้ -> 3 marks), base chars = 4 (ต ด ต ง)
  assert.equal(getVisualLength('ติดตั้ง'), 4);
  assert.equal(getVisualLength('ABC'), 3);
  assert.equal(getVisualLength(''), 0);

  // Short BOQ fits on 1 page
  const shortPages = paginateBoqCategories([
    {
      id: 'c1',
      name: 'งานบำรุงรักษาระบบปรับอากาศ',
      items: [
        { id: 'i1', description: 'ล้างเครื่องปรับอากาศ', unit: 'เครื่อง', quantity: 2, materialPrice: 0, laborPrice: 800, amount: 1600 },
      ],
    },
  ]);
  assert.equal(shortPages.length, 1);
  assert.equal(shortPages[0].isLastPage, true);

  // Long 50-row BOQ splits across multiple pages and never leaves a category header orphaned alone
  const bigCats = Array.from({ length: 10 }, (_, cIdx) => ({
    id: `cat-${cIdx}`,
    name: `หมวดงานที่ ${cIdx + 1} งานติดตั้งและทดสอบระบบปรับอากาศ`,
    items: Array.from({ length: 5 }, (_, iIdx) => ({
      id: `item-${cIdx}-${iIdx}`,
      description: `รายละเอียดงานย่อยที่ ${iIdx + 1} ตรวจสอบระบบและทำความสะอาดอุปกรณ์ทั้งหมด`,
      unit: 'JOB',
      quantity: 1,
      materialPrice: 1000,
      laborPrice: 500,
      amount: 1500,
    })),
  }));
  const longPages = paginateBoqCategories(bigCats);
  assert.ok(longPages.length >= 2, `Expected >=2 pages, got ${longPages.length}`);
  assert.equal(longPages[longPages.length - 1].isLastPage, true);
  for (let p = 0; p < longPages.length - 1; p++) {
    assert.equal(longPages[p].isLastPage, false);
    const lastRow = longPages[p].rows[longPages[p].rows.length - 1];
    const nextFirstRow = longPages[p + 1].rows[0];
    if (lastRow && nextFirstRow) {
      assert.equal(
        lastRow.kind === 'category' && nextFirstRow.kind === 'item',
        false,
        `Page ${p + 1} ends with orphaned category header`
      );
    }
  }

  // Numbered subitems (1.1, 1.2) render without dash prefix and bold
  const subPages = paginateBoqCategories([
    {
      id: 'cs1',
      name: 'งานระบบไฟฟ้า',
      items: [
        { id: 's1', description: 'ตู้ควบคุม MDB', unit: 'ชุด', quantity: 1, materialPrice: 5000, laborPrice: 1000, amount: 6000, styleJson: '{"rowKind":"subitem"}' },
        { id: 's2', description: '- เดินสายไฟเมน', unit: 'ม.', quantity: 10, materialPrice: 100, laborPrice: 50, amount: 1500 },
        { id: 's3', description: 'โคมไฟส่องสว่าง', unit: 'ชุด', quantity: 2, materialPrice: 800, laborPrice: 200, amount: 2000, styleJson: '{"rowKind":"subitem"}' },
      ],
    },
  ]);
  assert.equal(subPages[0].rows[1].itemNo, '1.1');
  assert.equal(subPages[0].rows[1].bold, true);
  assert.equal(subPages[0].rows[2].itemNo, '');
  assert.equal(subPages[0].rows[2].description, '- เดินสายไฟเมน');
  assert.equal(subPages[0].rows[3].itemNo, '1.2');
});
