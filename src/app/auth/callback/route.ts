import { createClient } from '@/lib/supabase/server';
import { db } from '@/lib/db';
import { profiles } from '@/lib/db/schema/auth';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

/**
 * API handler to exchange validation codes for active login sessions.
 * Handles redirections for OAuth (Google, Apple), password recovery, and email confirmations.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const { searchParams } = requestUrl;
  const code = searchParams.get('code');
  const errorParam = searchParams.get('error') || searchParams.get('error_description');

  const rawNext = searchParams.get('next') || '/account';
  // Prevent open redirect attacks: ensure next is a relative URL
  const safeNext = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/account';
  const isResetFlow = safeNext.includes('reset-password');

  // Resolve target origin dynamically to prevent redirecting to localhost on mobile or production
  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = forwardedHost || request.headers.get('host');
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const proto = forwardedProto || (host && !host.includes('localhost') && !host.includes('127.0.0.1') ? 'https' : 'http');
  let targetOrigin = host ? `${proto}://${host}` : requestUrl.origin;

  if (
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL) ||
    targetOrigin.includes('lexido.in') ||
    (host && host.includes('lexido.in'))
  ) {
    if (targetOrigin.includes('localhost') || targetOrigin.includes('127.0.0.1') || !targetOrigin) {
      targetOrigin = 'https://lexido.in';
    } else if (targetOrigin.includes('lexido.in')) {
      targetOrigin = 'https://lexido.in';
    }
  }
  targetOrigin = targetOrigin.replace(/\/+$/, '');

  // Handle direct OAuth error callback
  if (errorParam) {
    console.error('OAuth callback error reported from provider:', errorParam);
    const dest = isResetFlow ? '/forgot-password' : '/login';
    return NextResponse.redirect(`${targetOrigin}${dest}?error=${encodeURIComponent(errorParam)}`);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      const authUser = data.user;

      // Ensure customer profile row exists in Postgres DB
      try {
        const existing = await db
          .select({ id: profiles.id })
          .from(profiles)
          .where(eq(profiles.id, authUser.id))
          .limit(1);

        if (existing.length === 0) {
          const email = authUser.email || '';
          const fullName =
            authUser.user_metadata?.full_name ||
            authUser.user_metadata?.name ||
            (email ? email.split('@')[0] : 'Customer');
          const avatarUrl =
            authUser.user_metadata?.avatar_url ||
            authUser.user_metadata?.picture ||
            null;
          const username =
            (email ? email.split('@')[0] : 'user') +
            Math.floor(1000 + Math.random() * 9000);

          await db.insert(profiles).values({
            id: authUser.id,
            email,
            fullName,
            avatarUrl,
            username,
            role: 'customer',
            isActive: true,
          });
        }
      } catch (profileErr) {
        console.error('Failed to sync profile during OAuth callback:', profileErr);
      }

      return NextResponse.redirect(`${targetOrigin}${safeNext}`);
    } else if (error) {
      console.error('Failed to exchange code for session:', error.message);
      const dest = isResetFlow ? '/forgot-password' : '/login';
      const msg = isResetFlow
        ? 'Your password reset link has expired or is invalid. Please request a new link.'
        : error.message;
      return NextResponse.redirect(`${targetOrigin}${dest}?error=${encodeURIComponent(msg)}`);
    }
  }

  // Return to login or forgot-password with error indication on failure
  const dest = isResetFlow ? '/forgot-password' : '/login';
  const msg = isResetFlow
    ? 'Unable to verify reset link. Please request a new password reset.'
    : 'auth-callback-failed';
  return NextResponse.redirect(`${targetOrigin}${dest}?error=${encodeURIComponent(msg)}`);
}
