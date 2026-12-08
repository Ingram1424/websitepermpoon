import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const COOKIE_NAME = 'boq_auth_token';
const PUBLIC_PATHS = ['/login', '/health'];
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function hasValidSession(token: string | undefined): Promise<boolean> {
  const secret = process.env.JWT_SECRET;
  if (!token || !secret || secret.length < 32) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret));
    return true;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // CSRF defence in depth: state-changing API calls must come from our own origin.
  if (pathname.startsWith('/api/') && UNSAFE_METHODS.has(request.method)) {
    const origin = request.headers.get('origin');
    if (origin && origin !== request.nextUrl.origin) {
      const host = request.headers.get('host');
      let originHost = '';
      try { originHost = new URL(origin).host; } catch { /* invalid origin */ }
      if (!host || originHost !== host) {
        return NextResponse.json({ error: 'Forbidden (cross-origin request)' }, { status: 403 });
      }
    }
  }

  // Public: API (each handler enforces its own auth), build assets, login page, static files.
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next/') ||
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
    (/\.[^/]+$/.test(pathname) && !pathname.startsWith('/uploads/'))
  ) {
    return NextResponse.next();
  }

  // Everything else (pages and /uploads/*) needs a *valid* signed session, not just a cookie.
  if (!(await hasValidSession(request.cookies.get(COOKIE_NAME)?.value))) {
    if (pathname.startsWith('/uploads/')) {
      return new NextResponse('Unauthorized', { status: 401 });
    }
    const res = NextResponse.redirect(new URL('/login', request.url));
    res.cookies.delete(COOKIE_NAME);
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
