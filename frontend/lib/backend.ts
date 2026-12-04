/** Where the backend API lives. Server-side only (read at runtime, so the same image works in dev and prod). */
export const BACKEND_URL = (process.env.BACKEND_URL ?? "http://127.0.0.1:30420").replace(/\/$/, "");

const FORWARD = ["cookie", "content-type", "content-length", "accept", "user-agent"];
const BACK = ["content-type", "cache-control", "etag", "last-modified"];

/**
 * Same-origin pass-through to the backend: the browser only ever talks to the web app, so the admin session cookie
 * stays first-party and the backend never has to be exposed publicly.
 */
/** CSRF guard: a state-changing request that names an Origin must come from this site itself (browsers always send Origin on cross-site POSTs). */
function crossSite(req: Request) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return false;
  const origin = req.headers.get("origin");
  if (!origin) return false; // same-origin fetches from older browsers / non-browser clients; the cookie is SameSite=Lax + JSON-only
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return new URL(origin).host !== host; } catch { return true; }
}

export async function proxy(req: Request, path: string): Promise<Response> {
  if (crossSite(req)) return Response.json({ success: false, error: "คำขอไม่ถูกต้อง" }, { status: 403 });
  const headers = new Headers();
  for (const h of FORWARD) { const v = req.headers.get(h); if (v) headers.set(h, v); }
  // Never forward the visitor's own X-Forwarded-For / X-Real-IP (they could spoof them to dodge the rate limits).
  // Pass on only the right-most hop, i.e. the address our ingress appended, as a single value.
  const hops = (req.headers.get("x-forwarded-for") ?? "").split(",").map((h) => h.trim()).filter(Boolean);
  if (hops.length) headers.set("x-forwarded-for", hops[hops.length - 1]);
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let res: Response;
  try {
    res = await fetch(BACKEND_URL + path + new URL(req.url).search, {
      method: req.method, headers, body: hasBody ? req.body : undefined, redirect: "manual", cache: "no-store",
      ...(hasBody ? { duplex: "half" } : {}),
    } as RequestInit);
  } catch {
    return Response.json({ success: false, error: "ระบบหลังบ้านไม่พร้อมใช้งาน กรุณาลองใหม่อีกครั้ง" }, { status: 502 });
  }
  const out = new Headers();
  for (const h of BACK) { const v = res.headers.get(h); if (v) out.set(h, v); }
  for (const c of res.headers.getSetCookie()) out.append("set-cookie", c);
  return new Response(res.body, { status: res.status, headers: out });
}
