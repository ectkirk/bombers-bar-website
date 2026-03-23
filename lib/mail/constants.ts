import { env } from '@/lib/config/env';

export const SRP_MAIL_FOOTER = `<b>O'Bomber-care</b> is Bombers Bar's ship replacement program. Questions? Contact leadership on the Bombers Bar Discord <url=${env.NEXT_PUBLIC_DISCORD_INVITE_URL}>${env.NEXT_PUBLIC_DISCORD_INVITE_URL}</url>`;
