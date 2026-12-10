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
  isRole,
} from '../src/lib/roles.ts';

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

test('6-role permission matrix accepts all 6 roles and rejects legacy staff', () => {
  for (const r of ['admin', 'pm', 'accounting', 'pe', 'tech', 'customer']) {
    assert.equal(isRole(r), true);
  }
  assert.equal(isRole('staff'), false);
});

test('6-role capability helpers match permission table', () => {
  // Project scope: Admin, PM, Accounting see all; PE, Tech, Customer see scoped
  assert.equal(canViewAllProjects('admin'), true);
  assert.equal(canViewAllProjects('pm'), true);
  assert.equal(canViewAllProjects('accounting'), true);
  assert.equal(canViewAllProjects('pe'), false);
  assert.equal(canViewAllProjects('tech'), false);
  assert.equal(canViewAllProjects('customer'), false);

  // Create/edit/delete projects: Admin, PM only
  assert.equal(canManageProjects('admin'), true);
  assert.equal(canManageProjects('pm'), true);
  assert.equal(canManageProjects('accounting'), false);
  assert.equal(canManageProjects('pe'), false);
  assert.equal(canManageProjects('tech'), false);
  assert.equal(canManageProjects('customer'), false);
  assert.equal(canDeleteProjects('pm'), true);
  assert.equal(canDeleteProjects('accounting'), false);

  // Manage users: Admin, PM only (company settings: Admin only)
  assert.equal(canManageUsers('admin'), true);
  assert.equal(canManageUsers('pm'), true);
  assert.equal(canManageUsers('accounting'), false);
  assert.equal(canManageCompanySettings('admin'), true);
  assert.equal(canManageCompanySettings('pm'), false);

  // Cost management / documents: Admin, Accounting only
  assert.equal(canManageDocuments('admin'), true);
  assert.equal(canManageDocuments('accounting'), true);
  assert.equal(canManageDocuments('pm'), false);
  assert.equal(canManageDocuments('pe'), false);
  assert.equal(canManageDocuments('tech'), false);
  assert.equal(canManageDocuments('customer'), false);

  // View costs / project value: Admin, PM, Accounting, PE
  assert.equal(canViewCosts('admin'), true);
  assert.equal(canViewCosts('pm'), true);
  assert.equal(canViewCosts('accounting'), true);
  assert.equal(canViewCosts('pe'), true);
  assert.equal(canViewCosts('tech'), false);
  assert.equal(canViewCosts('customer'), false);

  // View profit: Admin, Accounting only
  assert.equal(canViewProfit('admin'), true);
  assert.equal(canViewProfit('accounting'), true);
  assert.equal(canViewProfit('pm'), false);
  assert.equal(canViewProfit('pe'), false);
  assert.equal(canViewProfit('tech'), false);
  assert.equal(canViewProfit('customer'), false);

  // View Contract/PO (all doc types): Admin, PM, Accounting, PE
  assert.equal(canViewAllDocumentTypes('admin'), true);
  assert.equal(canViewAllDocumentTypes('pm'), true);
  assert.equal(canViewAllDocumentTypes('accounting'), true);
  assert.equal(canViewAllDocumentTypes('pe'), true);
  assert.equal(canViewAllDocumentTypes('tech'), false);
  assert.equal(canViewAllDocumentTypes('customer'), false);
});
