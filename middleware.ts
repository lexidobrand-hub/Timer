import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { authConfig } from './src/core/config/auth';

function withTimeout<T>(promise: Promise<T>, ms = 1000): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  try {
    const supabase = createServerClient(
      authConfig.supabase.url,
      authConfig.supabase.anonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll().map(({ name, value }) => ({ name, value }));
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => request.cookies.set({ name, value, ...options }));
            response = NextResponse.next({
              request,
            });
            cookiesToSet.forEach(({ name, value, options }) => response.cookies.set({ name, value, ...options }));
          },
        },
      }
    );

    const userResult = await withTimeout(supabase.auth.getUser(), 1000);
    const user = userResult?.data?.user;
    const path = request.nextUrl.pathname;

    // Edge Route Protection
    const isPrivilegedRoute =
      path.startsWith('/builder') ||
      path.startsWith('/admin') ||
      path.startsWith('/supplier') ||
      path.startsWith('/account');

    if (isPrivilegedRoute && !user) {
      // Determine canonical request host & proto to prevent redirecting to localhost on mobile or production
      const forwardedHost = request.headers.get('x-forwarded-host');
      const host = forwardedHost || request.headers.get('host') || request.nextUrl.host;
      const forwardedProto = request.headers.get('x-forwarded-proto');
      const proto = forwardedProto || (host && !host.includes('localhost') && !host.includes('127.0.0.1') ? 'https' : 'http');

      let baseOrigin = host ? `${proto}://${host}` : request.nextUrl.origin;
      if (
        process.env.NODE_ENV === 'production' ||
        Boolean(process.env.VERCEL) ||
        baseOrigin.includes('lexido.in') ||
        (host && host.includes('lexido.in'))
      ) {
        baseOrigin = 'https://lexido.in';
      }
      baseOrigin = baseOrigin.replace(/\/+$/, '');

      const loginUrl = new URL(`${baseOrigin}/login`);
      loginUrl.searchParams.set('redirect', path);
      loginUrl.searchParams.set('redirectTo', path);
      return NextResponse.redirect(loginUrl);
    }
  } catch {
    // Prevent unhandled errors from breaking routing
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
