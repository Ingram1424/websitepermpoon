import { HttpException } from "@nestjs/common";
import type { Request } from "express";

/** Throw a JSON error `{ success:false, error }` with the given status (see ApiExceptionFilter). */
export const fail = (msg: string, status = 400): never => { throw new HttpException(msg, status); };
export const ok = (extra: object = {}) => ({ success: true, ...extra });

/**
 * Address used as the rate-limit key. The frontend proxy drops whatever the visitor sent and forwards a single hop,
 * so take the right-most entry: that is the one added by infrastructure we control, never the visitor's own claim.
 */
export const clientIp = (req: Pick<Request, "headers">) => {
  const xff = req.headers["x-forwarded-for"];
  const hops = (Array.isArray(xff) ? xff.join(",") : xff ?? "").split(",").map((h) => h.trim()).filter(Boolean);
  return hops[hops.length - 1] || "local";
};

// naive in-process limiter for public forms (single replica): at most `max` posts per address in `windowMs`
const hits = new Map<string, number[]>();
export function tooMany(req: Pick<Request, "headers">, bucket: string, max = 8, windowMs = 10 * 60_000) {
  const key = `${bucket}:${clientIp(req)}`, now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) { hits.set(key, recent); return true; }
  recent.push(now); hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    while (hits.size > 5000) hits.delete(hits.keys().next().value as string); // hard cap: drop the oldest keys
  }
  return false;
}
