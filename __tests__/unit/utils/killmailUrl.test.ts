import { describe, it, expect } from 'vitest';
import { extractKillmailUrl } from '@/lib/utils/killmailUrl';

describe('extractKillmailUrl', () => {
  describe('extracting from mail body', () => {
    it('should extract https URL from mail body', () => {
      const mailBody = 'Your ship was destroyed https://zkillboard.com/kill/123456789/ please submit';
      expect(extractKillmailUrl(mailBody)).toBe('https://zkillboard.com/kill/123456789/');
    });

    it('should extract http URL from mail body', () => {
      const mailBody = 'Ship loss: http://zkillboard.com/kill/987654321/';
      expect(extractKillmailUrl(mailBody)).toBe('http://zkillboard.com/kill/987654321/');
    });

    it('should extract URL without trailing slash', () => {
      const mailBody = 'Link: https://zkillboard.com/kill/111222333';
      expect(extractKillmailUrl(mailBody)).toBe('https://zkillboard.com/kill/111222333');
    });

    it('should handle case-insensitive matching', () => {
      const mailBody = 'Link: HTTPS://ZKILLBOARD.COM/kill/555666777/';
      expect(extractKillmailUrl(mailBody)).toBe('HTTPS://ZKILLBOARD.COM/kill/555666777/');
    });

    it('should extract first URL when multiple exist', () => {
      const mailBody = 'First: https://zkillboard.com/kill/111/ Second: https://zkillboard.com/kill/222/';
      expect(extractKillmailUrl(mailBody)).toBe('https://zkillboard.com/kill/111/');
    });

    it('should prioritize mail body URL over killmail ID', () => {
      const mailBody = 'Link: https://zkillboard.com/kill/123456789/';
      expect(extractKillmailUrl(mailBody, 999999999n)).toBe('https://zkillboard.com/kill/123456789/');
    });
  });

  describe('falling back to killmail ID', () => {
    it('should construct URL from bigint killmail ID when no URL in body', () => {
      expect(extractKillmailUrl(null, 123456789n)).toBe('https://zkillboard.com/kill/123456789/');
    });

    it('should construct URL from number killmail ID when no URL in body', () => {
      expect(extractKillmailUrl(null, 987654321)).toBe('https://zkillboard.com/kill/987654321/');
    });

    it('should construct URL when mail body has no zkillboard URL', () => {
      const mailBody = 'Please process my SRP request for my Hound.';
      expect(extractKillmailUrl(mailBody, 444555666n)).toBe('https://zkillboard.com/kill/444555666/');
    });

    it('should construct URL when mail body is empty string', () => {
      expect(extractKillmailUrl('', 777888999n)).toBe('https://zkillboard.com/kill/777888999/');
    });
  });

  describe('returning N/A', () => {
    it('should return N/A when mail body is null and no killmail ID', () => {
      expect(extractKillmailUrl(null)).toBe('N/A');
    });

    it('should return N/A when mail body is undefined and no killmail ID', () => {
      expect(extractKillmailUrl(undefined)).toBe('N/A');
    });

    it('should return N/A when mail body is null and killmail ID is null', () => {
      expect(extractKillmailUrl(null, null)).toBe('N/A');
    });

    it('should return N/A when mail body is null and killmail ID is undefined', () => {
      expect(extractKillmailUrl(null, undefined)).toBe('N/A');
    });

    it('should return N/A when mail body has no URL and killmail ID is null', () => {
      expect(extractKillmailUrl('No URL here', null)).toBe('N/A');
    });

    it('should return N/A when mail body has unrelated URL', () => {
      const mailBody = 'Check out https://evemaps.dotlan.net/system/Jita for more info';
      expect(extractKillmailUrl(mailBody, null)).toBe('N/A');
    });
  });

  describe('edge cases', () => {
    it('should handle killmail ID of 0', () => {
      expect(extractKillmailUrl(null, 0)).toBe('https://zkillboard.com/kill/0/');
    });

    it('should handle very large killmail IDs', () => {
      expect(extractKillmailUrl(null, 9999999999999n)).toBe('https://zkillboard.com/kill/9999999999999/');
    });
  });
});
