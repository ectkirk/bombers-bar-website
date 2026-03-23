import { format, formatDistanceToNow, parseISO } from 'date-fns';

const ZKILLBOARD_URL = 'https://zkillboard.com';
const EVE_WHO_URL = 'https://evewho.com';
const DOTLAN_URL = 'https://evemaps.dotlan.net';

export function getZkillboardUrl(killmailId: number): string {
  return `${ZKILLBOARD_URL}/kill/${killmailId}/`;
}

export function getEveWhoUrl(characterId: number): string {
  return `${EVE_WHO_URL}/character/${characterId}`;
}

export function getDotlanUrl(systemName: string): string {
  return `${DOTLAN_URL}/system/${systemName.replaceAll(' ', '_')}`;
}

export function formatISK(amount: number | null | undefined, decimals = 2): string {
  if (amount === null || amount === undefined) {
    return '0.00 ISK';
  }
  return `${amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ISK`;
}

export function formatDate(
  date: string | Date | null | undefined,
  formatString = 'MMM d, yyyy HH:mm'
): string {
  if (!date) {
    return '-';
  }

  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : date;
    return format(dateObj, formatString);
  } catch {
    return '-';
  }
}

export function formatRelativeTime(date: string | Date | null | undefined): string {
  if (!date) {
    return '-';
  }

  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : date;
    return formatDistanceToNow(dateObj, { addSuffix: true });
  } catch {
    return '-';
  }
}

export function formatFleetTime(scheduled_at: string, timezone: string = 'UTC'): string {
  const date = new Date(scheduled_at);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: timezone,
    timeZoneName: 'short',
  });
}

export function formatISKShort(value: number | string | null): string {
  if (!value) return '0 ISK';
  const numValue = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numValue) || numValue === 0) return '0 ISK';
  if (numValue >= 1e9) return `${(numValue / 1e9).toFixed(2)}B ISK`;
  if (numValue >= 1e6) return `${(numValue / 1e6).toFixed(2)}M ISK`;
  if (numValue >= 1e3) return `${(numValue / 1e3).toFixed(2)}K ISK`;
  return `${numValue.toFixed(0)} ISK`;
}

export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes) return '-';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}
