import { describe, it, expect } from 'vitest';
import {
  formatISK,
  formatDate,
  formatRelativeTime,
  getZkillboardUrl,
  getEveWhoUrl,
  getDotlanUrl,
} from '@/lib/utils/format';

describe('Format Utilities', () => {
  describe('formatISK', () => {
    it('should format positive numbers with ISK suffix', () => {
      expect(formatISK(1000000)).toBe('1,000,000.00 ISK');
    });

    it('should format with custom decimal places', () => {
      expect(formatISK(1234567.89, 0)).toBe('1,234,568 ISK');
      expect(formatISK(1234567.89, 1)).toBe('1,234,567.9 ISK');
    });

    it('should handle zero', () => {
      expect(formatISK(0)).toBe('0.00 ISK');
    });

    it('should handle null', () => {
      expect(formatISK(null)).toBe('0.00 ISK');
    });

    it('should handle undefined', () => {
      expect(formatISK(undefined)).toBe('0.00 ISK');
    });

    it('should handle negative numbers', () => {
      expect(formatISK(-1000000)).toBe('-1,000,000.00 ISK');
    });

    it('should handle large numbers', () => {
      expect(formatISK(1000000000000)).toBe('1,000,000,000,000.00 ISK');
    });
  });

  describe('formatDate', () => {
    it('should format ISO string to default format', () => {
      const result = formatDate('2024-01-15T12:30:00Z');
      expect(result).toMatch(/Jan 15, 2024/);
    });

    it('should format Date object', () => {
      const date = new Date('2024-06-20T09:00:00Z');
      const result = formatDate(date);
      expect(result).toMatch(/Jun 20, 2024/);
    });

    it('should use custom format string', () => {
      const result = formatDate('2024-01-15T12:30:00Z', 'yyyy-MM-dd');
      expect(result).toBe('2024-01-15');
    });

    it('should return dash for null', () => {
      expect(formatDate(null)).toBe('-');
    });

    it('should return dash for undefined', () => {
      expect(formatDate(undefined)).toBe('-');
    });

    it('should return dash for invalid date', () => {
      expect(formatDate('not-a-date')).toBe('-');
    });
  });

  describe('formatRelativeTime', () => {
    it('should format recent dates', () => {
      const recentDate = new Date(Date.now() - 5 * 60 * 1000);
      const result = formatRelativeTime(recentDate);
      expect(result).toContain('minutes ago');
    });

    it('should format ISO string', () => {
      const recentDate = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      const result = formatRelativeTime(recentDate);
      expect(result).toContain('hours ago');
    });

    it('should return dash for null', () => {
      expect(formatRelativeTime(null)).toBe('-');
    });

    it('should return dash for undefined', () => {
      expect(formatRelativeTime(undefined)).toBe('-');
    });

    it('should return dash for invalid date', () => {
      expect(formatRelativeTime('invalid')).toBe('-');
    });
  });

  describe('getZkillboardUrl', () => {
    it('should generate correct zkillboard URL', () => {
      expect(getZkillboardUrl(131006011)).toBe('https://zkillboard.com/kill/131006011/');
    });
  });

  describe('getEveWhoUrl', () => {
    it('should generate correct EVE Who URL', () => {
      expect(getEveWhoUrl(12345678)).toBe('https://evewho.com/character/12345678');
    });
  });

  describe('getDotlanUrl', () => {
    it('should generate correct Dotlan URL', () => {
      expect(getDotlanUrl('Jita')).toBe('https://evemaps.dotlan.net/system/Jita');
    });

    it('should handle system names with spaces', () => {
      expect(getDotlanUrl('New Eden')).toBe('https://evemaps.dotlan.net/system/New_Eden');
    });
  });
});
