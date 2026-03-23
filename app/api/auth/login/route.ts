import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { BaseSso } from '@/lib/auth/BaseSso';
import { handleRouteError } from '@/lib/api/errorHandler';

if (!process.env.EVE_CLIENT_ID || !process.env.EVE_SECRET_KEY || !process.env.EVE_CALLBACK_URL) {
  throw new Error('Missing required environment variables: EVE_CLIENT_ID, EVE_SECRET_KEY, EVE_CALLBACK_URL');
}

const eveSso = new BaseSso({
  clientId: process.env.EVE_CLIENT_ID,
  secretKey: process.env.EVE_SECRET_KEY,
  callbackUrl: process.env.EVE_CALLBACK_URL,
  label: 'Regular SSO',
});

const REGULAR_USER_SCOPES = ['publicData'];

export async function GET(request: NextRequest) {
  try {
    const state = eveSso.generateState();
    let returnUrl = request.nextUrl.searchParams.get('return_url') || '';

    // Prevent open redirect: only allow relative paths
    if (returnUrl && (!returnUrl.startsWith('/') || returnUrl.startsWith('//'))) {
      returnUrl = '';
    }

    const encodedState = returnUrl ? `${state}::${encodeURIComponent(returnUrl)}` : state;
    const authUrl = eveSso.getAuthorizationUrl(encodedState, REGULAR_USER_SCOPES);

    const cookieStore = await cookies();
    cookieStore.set('auth_state', encodedState, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 600, // 10 minutes
      path: '/',
    });

    return NextResponse.redirect(authUrl);
  } catch (error) {
    return handleRouteError(error, 'Failed to initiate login', 'AUTH');
  }
}
