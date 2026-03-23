import { NextRequest, NextResponse } from 'next/server';
import mailerSso from '@/lib/auth/mailerSso';
import { MAILER_SCOPES } from '@/lib/auth/scopes';
import { handleRouteError } from '@/lib/api/errorHandler';

export async function GET(request: NextRequest) {
  try {
    const randomState = mailerSso.generateState();
    let returnUrl = request.nextUrl.searchParams.get('return_url') || '/';

    // Prevent open redirect: only allow relative paths
    if (!returnUrl.startsWith('/') || returnUrl.startsWith('//')) {
      returnUrl = '/';
    }

    // State format: "randomstate:mailer:returnurl"
    const encodedReturnUrl = returnUrl ? encodeURIComponent(returnUrl) : '';
    const state = `${randomState}:mailer:${encodedReturnUrl}`;

    const authUrl = mailerSso.getAuthorizationUrl(state, MAILER_SCOPES);
    const response = NextResponse.redirect(authUrl);

    response.cookies.set('auth_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 10 * 60, // 10 minutes
      path: '/',
    });

    return response;
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to initiate mailer login', 'AUTH');
  }
}
