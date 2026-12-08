// Small, dependency-free security helpers (in-memory; single-instance deployment).

export const MIN_PASSWORD_LENGTH = 10;

/** Returns an error message (Thai) when the password is too weak, otherwise null. */
export function validatePassword(password: unknown): string | null {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`;
  }
  if (password.length > 128) return 'รหัสผ่านยาวเกินไป (สูงสุด 128 ตัวอักษร)';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
  }
  return null;
}

type Bucket = { count: number; first: number; lockedUntil: number };
const buckets = new Map<string, Bucket>();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

/** Seconds the caller must wait, or 0 when allowed. */
export function loginBlockedFor(key: string, now = Date.now()): number {
  const b = buckets.get(key);
  if (!b) return 0;
  if (b.lockedUntil > now) return Math.ceil((b.lockedUntil - now) / 1000);
  if (now - b.first > WINDOW_MS) buckets.delete(key);
  return 0;
}

export function recordLoginFailure(key: string, now = Date.now()): void {
  if (buckets.size > 5000) buckets.clear(); // bound memory
  const b = buckets.get(key);
  if (!b || now - b.first > WINDOW_MS) {
    buckets.set(key, { count: 1, first: now, lockedUntil: 0 });
    return;
  }
  b.count += 1;
  if (b.count >= MAX_FAILS) b.lockedUntil = now + LOCK_MS;
}

export function recordLoginSuccess(key: string): void {
  buckets.delete(key);
}

export function clientIp(request: Request): string {
  const xf = request.headers.get('x-forwarded-for');
  return (xf ? xf.split(',')[0].trim() : request.headers.get('x-real-ip')) || 'unknown';
}

/** Test-only reset. */
export function _resetLoginLimiter(): void {
  buckets.clear();
}
