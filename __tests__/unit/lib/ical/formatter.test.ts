import { describe, it, expect } from 'vitest';
import { escapeIcalText, formatIcalDate, foldLine } from '@/lib/ical/formatter';

describe('escapeIcalText', () => {
  it('escapes backslashes', () => {
    expect(escapeIcalText('path\\to\\file')).toBe('path\\\\to\\\\file');
  });

  it('escapes semicolons', () => {
    expect(escapeIcalText('key;value')).toBe('key\\;value');
  });

  it('escapes commas', () => {
    expect(escapeIcalText('one, two, three')).toBe('one\\, two\\, three');
  });

  it('escapes newlines', () => {
    expect(escapeIcalText('line1\nline2')).toBe('line1\\nline2');
  });

  it('escapes multiple special characters together', () => {
    expect(escapeIcalText('FC: John\\Smith; Staging: Jita, Perimeter\nNotes')).toBe(
      'FC: John\\\\Smith\\; Staging: Jita\\, Perimeter\\nNotes'
    );
  });

  it('returns unchanged text when no special characters', () => {
    expect(escapeIcalText('Plain text')).toBe('Plain text');
  });

  it('handles empty string', () => {
    expect(escapeIcalText('')).toBe('');
  });
});

describe('formatIcalDate', () => {
  it('formats date to iCal UTC format', () => {
    const date = new Date('2026-01-19T14:30:00.000Z');
    expect(formatIcalDate(date)).toBe('20260119T143000Z');
  });

  it('preserves UTC timezone indicator', () => {
    const date = new Date('2026-12-31T23:59:59.999Z');
    expect(formatIcalDate(date)).toBe('20261231T235959Z');
  });

  it('removes milliseconds', () => {
    const date = new Date('2026-06-15T08:00:00.123Z');
    expect(formatIcalDate(date)).toBe('20260615T080000Z');
  });

  it('handles midnight', () => {
    const date = new Date('2026-03-01T00:00:00.000Z');
    expect(formatIcalDate(date)).toBe('20260301T000000Z');
  });
});

describe('foldLine', () => {
  it('returns short lines unchanged', () => {
    const short = 'SUMMARY:Short title';
    expect(foldLine(short)).toBe(short);
  });

  it('returns exactly 75 character lines unchanged', () => {
    const exact = 'A'.repeat(75);
    expect(foldLine(exact)).toBe(exact);
  });

  it('folds lines longer than 75 characters', () => {
    const long = 'DESCRIPTION:' + 'A'.repeat(100);
    const folded = foldLine(long);

    expect(folded).toContain('\r\n');
    const lines = folded.split('\r\n');
    expect(lines[0].length).toBe(75);
    expect(lines[1].startsWith(' ')).toBe(true);
  });

  it('continues folding very long lines', () => {
    const veryLong = 'X'.repeat(200);
    const folded = foldLine(veryLong);

    const lines = folded.split('\r\n');
    expect(lines.length).toBe(3);
    expect(lines[0].length).toBe(75);
    expect(lines[1].length).toBe(75);
    expect(lines[1].startsWith(' ')).toBe(true);
    expect(lines[2].startsWith(' ')).toBe(true);
  });

  it('handles empty string', () => {
    expect(foldLine('')).toBe('');
  });

  it('continuation lines have space prefix per RFC 5545', () => {
    const long = 'Y'.repeat(100);
    const folded = foldLine(long);
    const lines = folded.split('\r\n');

    for (let i = 1; i < lines.length; i++) {
      expect(lines[i][0]).toBe(' ');
    }
  });

  it('prefers breaking at word boundaries', () => {
    const text =
      'DESCRIPTION:FC: John Smith\\nStaging: Jita\\nComms: BB Channel\\n\\nCustom description here';
    const folded = foldLine(text);

    expect(folded).not.toMatch(/\w\r\n \w/);
  });

  it('breaks after escape sequences when possible', () => {
    const text = 'DESCRIPTION:' + 'Word '.repeat(20) + '\\nMore text after newline';
    const folded = foldLine(text);
    const lines = folded.split('\r\n');

    const hasCleanBreak = lines.some((line) => line.endsWith('\\n') || line.endsWith(' '));
    expect(hasCleanBreak).toBe(true);
  });
});
