export const PUBLIC_DATA = 'publicData';

export const CHARACTER_SCOPES = {
  MAIL_READ: 'esi-mail.read_mail.v1',
  MAIL_SEND: 'esi-mail.send_mail.v1',
} as const;

export const CORPORATION_SCOPES = {
  WALLETS: 'esi-wallet.read_corporation_wallets.v1',
} as const;

export function buildScopeString(scopes: readonly string[] | string[]): string {
  return [...new Set(scopes)].join(' ');
}

export const REGULAR_USER_SCOPES: string[] = [PUBLIC_DATA];

export const MAILER_SCOPES = [
  PUBLIC_DATA,
  CHARACTER_SCOPES.MAIL_SEND,
  CHARACTER_SCOPES.MAIL_READ,
  CORPORATION_SCOPES.WALLETS,
] as const;
