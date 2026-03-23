function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string, fallback: string = ''): string {
  return process.env[name] || fallback;
}

export const env = {
  NEXT_PUBLIC_BASE_URL: required('NEXT_PUBLIC_BASE_URL'),
  NEXT_PUBLIC_DISCORD_INVITE_URL: required('NEXT_PUBLIC_DISCORD_INVITE_URL'),
  ESI_USER_AGENT: required('ESI_USER_AGENT'),

  DISCORD_LOGO_URL: optional('DISCORD_LOGO_URL'),
  NPSI_CALENDAR_URL: optional('NPSI_CALENDAR_URL'),
  MOTD_FAQ_CHANNEL_ID: optional('MOTD_FAQ_CHANNEL_ID'),
  MOTD_FITTINGS_CHANNEL_ID: optional('MOTD_FITTINGS_CHANNEL_ID'),
  MOTD_SKILL_PLANS_CHANNEL_ID: optional('MOTD_SKILL_PLANS_CHANNEL_ID'),
  MOTD_SRP_ENTITY_ID: optional('MOTD_SRP_ENTITY_ID'),
};
