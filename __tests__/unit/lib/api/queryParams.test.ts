import { describe, it, expect } from 'vitest';
import { parsePaginationParams } from '@/lib/api/queryParams';

describe('parsePaginationParams', () => {
  describe('default values', () => {
    it('should return default limit=100 and offset=0 when no params provided', () => {
      const searchParams = new URLSearchParams();
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should return only default offset when only limit provided', () => {
      const searchParams = new URLSearchParams('limit=50');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 50, offset: 0 });
    });

    it('should return only default limit when only offset provided', () => {
      const searchParams = new URLSearchParams('offset=20');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 20 });
    });
  });

  describe('custom default limit', () => {
    it('should use custom default limit when no limit param provided', () => {
      const searchParams = new URLSearchParams();
      const result = parsePaginationParams(searchParams, { defaultLimit: 50 });
      expect(result).toEqual({ limit: 50, offset: 0 });
    });

    it('should use provided limit over custom default', () => {
      const searchParams = new URLSearchParams('limit=25');
      const result = parsePaginationParams(searchParams, { defaultLimit: 50 });
      expect(result).toEqual({ limit: 25, offset: 0 });
    });
  });

  describe('max limit enforcement', () => {
    it('should cap limit at maxLimit when limit exceeds it', () => {
      const searchParams = new URLSearchParams('limit=1000');
      const result = parsePaginationParams(searchParams, { maxLimit: 500 });
      expect(result).toEqual({ limit: 500, offset: 0 });
    });

    it('should allow limit equal to maxLimit', () => {
      const searchParams = new URLSearchParams('limit=500');
      const result = parsePaginationParams(searchParams, { maxLimit: 500 });
      expect(result).toEqual({ limit: 500, offset: 0 });
    });

    it('should allow limit below maxLimit', () => {
      const searchParams = new URLSearchParams('limit=100');
      const result = parsePaginationParams(searchParams, { maxLimit: 500 });
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should cap default limit at maxLimit', () => {
      const searchParams = new URLSearchParams();
      const result = parsePaginationParams(searchParams, { defaultLimit: 1000, maxLimit: 500 });
      expect(result).toEqual({ limit: 500, offset: 0 });
    });
  });

  describe('invalid values handling', () => {
    it('should use default limit when limit is NaN', () => {
      const searchParams = new URLSearchParams('limit=abc');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should use default offset when offset is NaN', () => {
      const searchParams = new URLSearchParams('offset=xyz');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should use default limit when limit is negative', () => {
      const searchParams = new URLSearchParams('limit=-10');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should use default offset when offset is negative', () => {
      const searchParams = new URLSearchParams('offset=-5');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should use custom default limit when limit is invalid', () => {
      const searchParams = new URLSearchParams('limit=invalid');
      const result = parsePaginationParams(searchParams, { defaultLimit: 50 });
      expect(result).toEqual({ limit: 50, offset: 0 });
    });

    it('should handle empty string values', () => {
      const searchParams = new URLSearchParams('limit=&offset=');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should handle floating point values by truncating', () => {
      const searchParams = new URLSearchParams('limit=50.7&offset=10.3');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 50, offset: 10 });
    });
  });

  describe('combined options', () => {
    it('should apply both defaultLimit and maxLimit', () => {
      const searchParams = new URLSearchParams();
      const result = parsePaginationParams(searchParams, { defaultLimit: 200, maxLimit: 500 });
      expect(result).toEqual({ limit: 200, offset: 0 });
    });

    it('should apply maxLimit even when default is used', () => {
      const searchParams = new URLSearchParams();
      const result = parsePaginationParams(searchParams, { defaultLimit: 600, maxLimit: 500 });
      expect(result).toEqual({ limit: 500, offset: 0 });
    });
  });

  describe('edge cases', () => {
    it('should treat zero limit as invalid and use default', () => {
      const searchParams = new URLSearchParams('limit=0');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should handle zero offset', () => {
      const searchParams = new URLSearchParams('offset=0');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 100, offset: 0 });
    });

    it('should cap very large limit at global max (500)', () => {
      const searchParams = new URLSearchParams('limit=999999&offset=888888');
      const result = parsePaginationParams(searchParams);
      expect(result).toEqual({ limit: 500, offset: 888888 });
    });
  });
});
