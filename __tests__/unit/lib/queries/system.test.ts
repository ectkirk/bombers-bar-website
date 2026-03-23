import { describe, it, expect } from 'vitest';
import { testConnection, clearIdleConnections } from '@/lib/queries/system';

describe('System Query Functions', () => {
  describe('testConnection', () => {
    it('should return true when database is connected', async () => {
      const result = await testConnection();

      expect(result).toBe(true);
    });
  });

  // Note: clearIdleConnections tests are skipped because they terminate
  // database connections used by other parallel tests
  describe.skip('clearIdleConnections', () => {
    it('should execute without throwing', async () => {
      await expect(clearIdleConnections()).resolves.not.toThrow();
    });

    it('should still allow queries after clearing idle connections', async () => {
      await clearIdleConnections();

      const connectionOk = await testConnection();
      expect(connectionOk).toBe(true);
    });
  });
});
