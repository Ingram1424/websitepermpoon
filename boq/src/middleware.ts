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
    const secFetchSite = request.headers.get('sec-fetch-site');
    if (secFetchSite === 'cross-site') {
      return NextResponse.json({ error: 'Forbidden (cross-origin request)' }, { status: 403 });
    }
    if (origin && origin !== request.nextUrl.origin) {
      const reqHost = (request.headers.get('host') ?? '').split(',')[0].trim().replace(/:(80|443)$/, '');
      const fwdHost = (request.headers.get('x-forwarded-host') ?? request.headers.get('x-original-host') ?? '').split(',')[0].trim().replace(/:(80|443)$/, '');
      const effectiveHost = fwdHost || reqHost;
      let originHost = '';
      try { originHost = new URL(origin).host; } catch { /* invalid origin */ }
      const localOriginMatch = originHost.match(/^(?:localhost|127\.0\.0\.1):(\d+)$/);
      const localHostMatch = effectiveHost.match(/^(?:localhost|127\.0\.0\.1):(\d+)$/);
      // VS Code Dev Tunnels may rewrite Origin to http://localhost:<port> while keeping X-Forwarded-Host as *-<port>.*.devtunnels.ms (or vice versa).
      const devTunnelSameOrigin =
        (!!localOriginMatch && fwdHost.endsWith('.devtunnels.ms') && fwdHost.includes(`-${localOriginMatch[1]}.`)) ||
        (!!localHostMatch && originHost.endsWith('.devtunnels.ms') && originHost.includes(`-${localHostMatch[1]}.`));
      if (!originHost || (originHost !== effectiveHost && !devTunnelSameOrigin)) {
        console.warn('[csrf] blocked', { origin, reqHost, fwdHost, sfs: secFetchSite });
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
