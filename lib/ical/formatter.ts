export function escapeIcalText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

export function formatIcalDate(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

// Prefer breaking after spaces or escape sequences (\n, \,, etc.)
function findBreakPoint(text: string, targetLength: number): number {
  const minLength = Math.max(targetLength - 20, 1);

  for (let i = targetLength; i >= minLength; i--) {
    if (text[i] === ' ') return i + 1;
    if (text[i - 1] === 'n' && text[i - 2] === '\\') return i;
    if (text[i - 1] === ',' && text[i - 2] === '\\') return i;
    if (text[i - 1] === ';' && text[i - 2] === '\\') return i;
  }

  return targetLength;
}

// RFC 5545: fold at 75 chars, prefer word boundaries
export function foldLine(line: string): string {
  const maxLength = 75;
  if (line.length <= maxLength) return line;

  const parts: string[] = [];
  let remaining = line;

  const firstBreak = findBreakPoint(remaining, maxLength);
  parts.push(remaining.slice(0, firstBreak));
  remaining = remaining.slice(firstBreak);

  while (remaining.length > 0) {
    const breakPoint = findBreakPoint(remaining, maxLength - 1);
    parts.push(' ' + remaining.slice(0, breakPoint));
    remaining = remaining.slice(breakPoint);
  }

  return parts.join('\r\n');
}
