import { BaseSso } from './BaseSso';
import { logger } from '../utils/logger';

const clientId = process.env.MAILER_CLIENT_ID || '';
const secretKey = process.env.MAILER_SECRET_KEY || '';
const callbackUrl = process.env.EVE_CALLBACK_URL || '';

if (!clientId) {
  logger.error('MAILER_CLIENT_ID not configured - mailer operations will fail', undefined, {
    module: 'MAILER_SSO',
  });
}

if (!secretKey) {
  logger.error('MAILER_SECRET_KEY not configured - mailer operations will fail', undefined, {
    module: 'MAILER_SSO',
  });
}

const mailerSso = new BaseSso({
  clientId,
  secretKey,
  callbackUrl,
  label: 'Mailer SSO',
});

export default mailerSso;
