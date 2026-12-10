import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { getSetting, setSetting } from "../content/data.js";
import { checkHash, hashPassword } from "../common/password.js";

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

function readCookie(req: Pick<Request, "headers">, name: string) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

export async function verifyPassword(pw: string) {
  const localTestPw = process.env.NODE_ENV !== "production" ? process.env.LOCAL_TEST_PASSWORD : undefined;
  if (localTestPw && eq(pw, localTestPw)) return true;
  const stored = await getSetting<string>("adminPasswordHash");
  if (stored) return checkHash(pw, stored);
  const envPw = process.env.ADMIN_PASSWORD; // bootstrap / preview mode
  return bootstrapPasswordUsable(envPw) && eq(pw, envPw!);
}

/** In production the bootstrap password from the environment must be at least 8 characters; a weak one (e.g. a dev "1234") is refused. */
export function bootstrapPasswordUsable(pw: string | undefined, env = process.env.NODE_ENV) {
  return !!pw && (env !== "production" || pw.length >= 8);
}

export async function changePassword(pw: string) {
  await setSetting("adminPasswordHash", await hashPassword(pw));
}

export function startSession(res: Response) {
  const exp = String(Date.now() + TTL_MS);
  res.cookie(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TTL_MS,
  });
}
export async function revokeSessions(offsetMs = 0) {
  // Tokens are stateless, so record the time: any token issued before it stops working (a copied cookie cannot be replayed).
  try { await setSetting("sessionsRevokedAt", Date.now() + offsetMs); } catch { /* preview mode has no storage */ }
}
/** Clears the caller's cookie. Sessions are revoked only for a real admin, so an anonymous request cannot log everyone out. */
export async function endSession(req: Pick<Request, "headers">, res: Response) {
  const admin = await isAdmin(req);
  res.clearCookie(COOKIE, { path: "/" });
  if (admin) await revokeSessions();
}

export async function isAdmin(req: Pick<Request, "headers">) {
  const v = readCookie(req, COOKIE);
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!sig || !eq(sig, sign(exp)) || Number(exp) <= Date.now()) return false;
  const revokedAt = await getSetting<number>("sessionsRevokedAt");
  return !revokedAt || Number(exp) - TTL_MS > revokedAt;
}

// naive in-process login throttle (single replica)
const fails = new Map<string, { n: number; until: number }>();
export function throttled(ip: string) { const f = fails.get(ip); return !!f && f.n >= 5 && f.until > Date.now(); }
export function recordFail(ip: string) {
  const now = Date.now(), f = fails.get(ip);
  fails.set(ip, { n: (f && f.until > now ? f.n : 0) + 1, until: now + 15 * 60_000 });
  if (fails.size > 5000) {
    for (const [k, v] of fails) if (v.until <= now) fails.delete(k);
    while (fails.size > 5000) fails.delete(fails.keys().next().value as string);
  }
}
export function clearFails(ip: string) { fails.delete(ip); }
