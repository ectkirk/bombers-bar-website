export function extractKillmailUrl(
  mailBody: string | null | undefined,
  killmailId?: bigint | number | null
): string {
  if (mailBody) {
    const zkbUrlMatch = mailBody.match(/(https?:\/\/zkillboard\.com\/kill\/\d+\/?)/i);
    if (zkbUrlMatch) {
      return zkbUrlMatch[0];
    }
  }

  if (killmailId !== null && killmailId !== undefined) {
    return `https://zkillboard.com/kill/${killmailId}/`;
  }

  return 'N/A';
}
