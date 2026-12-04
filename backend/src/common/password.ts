import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64url")}$${(await scrypt(pw, salt, 64)).toString("base64url")}`;
}
export async function checkHash(pw: string, stored: string) {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const h = (await scrypt(pw, Buffer.from(salt, "base64url"), 64)).toString("base64url");
  const a = Buffer.from(h), b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
