import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getSetting, setSetting } from "./data";
import { checkHash, hashPassword } from "./password";

const COOKIE = "pp_admin";
const TTL_MS = 1000 * 60 * 60 * 8;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return s;
}
const sign = (v: string) => createHmac("sha256", secret()).update(v).digest("base64url");
const eq = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function verifyPassword(pw: string) {
  const stored = await getSetting<string>("adminPasswordHash");
  if (stored) return checkHash(pw, stored);
  const envPw = process.env.ADMIN_PASSWORD; // bootstrap / preview mode
  return !!envPw && eq(pw, envPw);
}

export async function changePassword(pw: string) {
  await setSetting("adminPasswordHash", await hashPassword(pw));
}

export async function startSession() {
  const exp = String(Date.now() + TTL_MS);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TTL_MS / 1000,
  });
}
export async function endSession() { (await cookies()).delete(COOKIE); }

export async function isAdmin() {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  return !!sig && eq(sig, sign(exp)) && Number(exp) > Date.now();
}

// naive in-process login throttle (single replica)
const fails = new Map<string, { n: number; until: number }>();
export function throttled(ip: string) { const f = fails.get(ip); return !!f && f.n >= 5 && f.until > Date.now(); }
export function recordFail(ip: string) { const f = fails.get(ip); fails.set(ip, { n: (f && f.until > Date.now() ? f.n : 0) + 1, until: Date.now() + 15 * 60_000 }); }
export function clearFails(ip: string) { fails.delete(ip); }
