import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getSetting, setSetting } from "../content/data.js";
import { sendMail } from "../common/mailer.js";
import { changePassword, revokeSessions } from "./auth.js";

const KEY = "recoveryToken";
const TTL_MS = 15 * 60_000;
const MAX_TRIES = 5;
type Stored = { hash: string; exp: number; tries: number };
const sha = (t: string) => createHash("sha256").update(t).digest("base64url");

// at most this many recovery e-mails per hour for the whole site, whatever the number of addresses asking (mail-bomb guard)
const sent: number[] = [];
const globalBudget = () => { const now = Date.now(); while (sent.length && now - sent[0] > 3_600_000) sent.shift(); if (sent.length >= 6) return false; sent.push(now); return true; };

/** Base address used in the e-mailed link. In production it must be configured explicitly (https domain). */
const baseUrl = () => process.env.PUBLIC_URL?.replace(/\/$/, "") || (process.env.NODE_ENV === "production" ? "" : "http://127.0.0.1:30410");

/**
 * Sends a one-time reset link to RECOVERY_EMAIL only (never to an address the visitor typed). Silent when not configured,
 * so the caller can answer every request the same way. The token is stored hashed; a new request replaces the previous token.
 */
export async function requestRecovery(): Promise<void> {
  const to = process.env.RECOVERY_EMAIL?.trim(), base = baseUrl();
  if (!to || !base || !globalBudget()) return;
  const token = randomBytes(32).toString("base64url");
  await setSetting(KEY, { hash: sha(token), exp: Date.now() + TTL_MS, tries: 0 } satisfies Stored);
  const ok = await sendMail({
    to,
    subject: "ตั้งรหัสผ่านหลังบ้านใหม่ — เพิ่มพูน คอนทรัคชั่น",
    text: [
      "มีการขอตั้งรหัสผ่านหลังบ้านใหม่สำหรับเว็บไซต์เพิ่มพูน คอนทรัคชั่น",
      "",
      `กดลิงก์นี้เพื่อตั้งรหัสผ่านใหม่ (ใช้ได้ครั้งเดียว ภายใน 15 นาที):`,
      `${base}/admin?reset=${token}`,
      "",
      "ถ้าคุณไม่ได้เป็นคนขอ ให้ไม่ต้องทำอะไร รหัสผ่านเดิมยังใช้ได้ตามปกติ และอย่าส่งต่ออีเมลนี้ให้ใคร",
    ].join("\n"),
  });
  if (!ok) await setSetting(KEY, null); // nothing was delivered: do not leave a live token behind
}

/** Verifies the token (single use, 15 min, max 5 wrong tries) and sets the new password. */
export async function confirmRecovery(token: string, next: string): Promise<boolean> {
  const s = await getSetting<Stored>(KEY);
  if (!s || s.exp <= Date.now()) return false;
  const a = Buffer.from(sha(token)), b = Buffer.from(s.hash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await setSetting(KEY, s.tries + 1 >= MAX_TRIES ? null : { ...s, tries: s.tries + 1 });
    return false;
  }
  await setSetting(KEY, null); // single use: burn it before anything else
  await changePassword(next);
  await revokeSessions(-1);
  return true;
}
