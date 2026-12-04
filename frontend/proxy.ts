import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isAiBot, isScannerPath } from "@/lib/bots";

/** Turns away AI crawlers and vulnerability scanners before any page renders. robots.txt and /health stay reachable for everyone. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/robots.txt" || pathname === "/health") return NextResponse.next();
  if (isAiBot(req.headers.get("user-agent"))) return new NextResponse("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
  if (isScannerPath(pathname)) return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
