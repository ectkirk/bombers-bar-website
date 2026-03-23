import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import { getRoles } from '@/lib/auth/roles';
import { storeRefreshToken as storeMailerRefreshToken } from '@/lib/mailerToken';
import { BaseSso } from '@/lib/auth/BaseSso';
import mailerSso from '@/lib/auth/mailerSso';
import { logger } from '@/lib/utils/logger';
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

if (!process.env.JWT_SECRET) throw new Error('Missing required environment variable: JWT_SECRET');
const JWT_SECRET: string = process.env.JWT_SECRET;

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get('code');
    const state = request.nextUrl.searchParams.get('state');

    if (!code || !state) {
      return NextResponse.json({ error: 'Missing code or state parameter' }, { status: 400 });
    }

    const cookieStore = await cookies();
    const savedState = cookieStore.get('auth_state')?.value;

    if (!savedState || savedState !== state) {
      return NextResponse.json(
        { error: 'Invalid state parameter - possible CSRF attack' },
        { status: 403 }
      );
    }

    // State format: "randomstate:flow:returnurl"
    let flowType: string | null = null;
    let returnUrl: string | null = null;

    if (state.includes(':')) {
      const parts = state.split(':');
      flowType = parts[1] || null; // 'mailer' or empty/undefined
      if (parts.length > 2) {
        const encodedUrl = parts.slice(2).join(':');
        returnUrl = encodedUrl ? decodeURIComponent(encodedUrl) : null;
      }
    }

    // Prevent open redirect: only allow relative paths
    if (returnUrl && (!returnUrl.startsWith('/') || returnUrl.startsWith('//'))) {
      returnUrl = null;
    }

    const isMailerFlow = flowType === 'mailer';
    logger.debug('SSO callback received', {
      module: 'AUTH',
      flow: isMailerFlow ? 'mailer' : 'regular',
      hasReturnUrl: !!returnUrl,
    });

    const ssoService = isMailerFlow ? mailerSso : eveSso;

    const tokens = await ssoService.exchangeCodeForToken(code);

    if (!tokens || !tokens.access_token) {
      logger.error('Token exchange failed - missing access_token', undefined, { module: 'AUTH' });
      return NextResponse.json(
        { error: 'Authentication failed - invalid token response' },
        { status: 500 }
      );
    }

    const characterInfo = await ssoService.getCharacterInfo(tokens.access_token);

    if (!characterInfo || !characterInfo.CharacterID) {
      return NextResponse.json({ error: 'Failed to get character information' }, { status: 401 });
    }

    logger.info('Character authenticated', {
      module: 'AUTH',
      characterName: characterInfo.CharacterName,
      characterId: characterInfo.CharacterID,
      flow: isMailerFlow ? 'mailer' : 'regular',
    });

    if (isMailerFlow) {
      const expectedMailerCharacterId = parseInt(process.env.MAILER_CHARACTER_ID || '0');

      if (!expectedMailerCharacterId) {
        logger.error('MAILER_CHARACTER_ID not configured in environment', undefined, {
          module: 'AUTH',
        });
        return NextResponse.json(
          { error: 'Mailer character ID not configured. Contact administrator.' },
          { status: 500 }
        );
      }

      if (characterInfo.CharacterID !== expectedMailerCharacterId) {
        logger.warn('Wrong character attempted mailer login', {
          module: 'AUTH',
          expected: expectedMailerCharacterId,
          got: characterInfo.CharacterID,
          characterName: characterInfo.CharacterName,
        });
        return NextResponse.json(
          {
            error: 'Security Error',
            message:
              `This character (${characterInfo.CharacterName}) is not authorized as the mailer service account. ` +
              `Only the designated mailer character can be authorized. Please log in with the correct character.`,
          },
          { status: 403 }
        );
      }

      if (!tokens.refresh_token) {
        logger.error('Token exchange succeeded but missing refresh_token', undefined, {
          module: 'AUTH',
        });
        return NextResponse.json(
          { error: 'Authentication failed - missing refresh token' },
          { status: 500 }
        );
      }

      try {
        await storeMailerRefreshToken(tokens.refresh_token);
        logger.info('Mailer refresh token stored successfully', {
          module: 'AUTH',
          characterName: characterInfo.CharacterName,
          characterId: characterInfo.CharacterID,
        });

        const successUrl = new URL(returnUrl || '/', request.url);
        successUrl.searchParams.set('mailer_authorized', 'true');

        const response = NextResponse.redirect(successUrl);
        response.cookies.delete('auth_state');

        return response;
      } catch (error: unknown) {
        return handleRouteError(error, 'Failed to store mailer token', 'AUTH');
      }
    }

    const roles = await getRoles(characterInfo.CharacterID);

    logger.info('User authenticated successfully', {
      module: 'AUTH',
      characterName: characterInfo.CharacterName,
      characterId: characterInfo.CharacterID,
      roles,
    });

    const jwtPayload = {
      character_id: characterInfo.CharacterID,
      character_name: characterInfo.CharacterName,
      roles,
      iat: Math.floor(Date.now() / 1000),
    };

    const token = jwt.sign(jwtPayload, JWT_SECRET, {
      expiresIn: '7d',
    });

    const redirectUrl = returnUrl || '/srp';

    const response = NextResponse.redirect(new URL(redirectUrl, request.url));

    response.cookies.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    });

    response.cookies.delete('auth_state');

    return response;
  } catch (error) {
    return handleRouteError(error, 'Authentication failed', 'AUTH');
  }
}
