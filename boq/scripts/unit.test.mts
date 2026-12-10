// Unit tests for pure security helpers (no DB, no server).
import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePassword, loginBlockedFor, recordLoginFailure, recordLoginSuccess, _resetLoginLimiter } from '../src/lib/security.ts';
import { canDeleteProjects, canManageCompanySettings, canManageProjects, canManageUsers, isRole } from '../src/lib/roles.ts';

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

test('role set accepts Admin and Staff and rejects legacy roles', () => {
  assert.equal(isRole('admin'), true);
  assert.equal(isRole('staff'), true);
  assert.equal(isRole('pe'), false);
});

test('Admin-only permissions remain restricted while Staff can manage projects', () => {
  assert.equal(canManageUsers('admin'), true);
  assert.equal(canManageUsers('staff'), false);
  assert.equal(canManageCompanySettings('admin'), true);
  assert.equal(canManageCompanySettings('staff'), false);
  assert.equal(canDeleteProjects('admin'), true);
  assert.equal(canDeleteProjects('staff'), false);
  assert.equal(canManageProjects('staff'), true);
});
