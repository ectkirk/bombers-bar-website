import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createTestFC, deleteTestFC } from '@/__tests__/setup/db';
import { getRoles, hasRole, isAdmin, hasAuthorizedAccess } from '@/lib/auth/roles';
import { ROLES } from '@/lib/auth/roles';

describe('Role-Based Access Control', () => {
  const testCharacterId = 999999999;
  const testFCCharacterId = 999999998;

  beforeAll(async () => {
    await createTestFC(testFCCharacterId, 'Test FC');
  });

  afterAll(async () => {
    await deleteTestFC(testFCCharacterId);
  });

  describe('isAdmin', () => {
    it('should return false for non-admin character', () => {
      expect(isAdmin(testCharacterId)).toBe(false);
    });

    it('should handle string character IDs', () => {
      expect(isAdmin(String(testCharacterId))).toBe(false);
    });
  });

  describe('getRoles', () => {
    it('should return user role for any authenticated character', async () => {
      const roles = await getRoles(testCharacterId);
      expect(roles).toContain(ROLES.USER);
    });

    it('should include FC access level for fleet commanders', async () => {
      const roles = await getRoles(testFCCharacterId);
      expect(roles).toContain(ROLES.USER);
      expect(roles).toContain('FC');
    });
  });

  describe('hasRole', () => {
    it('should return true when character has the role', async () => {
      const result = await hasRole(testFCCharacterId, 'FC');
      expect(result).toBe(true);
    });

    it('should return false when character does not have the role', async () => {
      const result = await hasRole(testCharacterId, 'FC');
      expect(result).toBe(false);
    });
  });

  describe('hasAuthorizedAccess', () => {
    it('should return true for FC with access level', async () => {
      const result = await hasAuthorizedAccess(testFCCharacterId);
      expect(result).toBe(true);
    });

    it('should return false for regular user without access level', async () => {
      const result = await hasAuthorizedAccess(testCharacterId);
      expect(result).toBe(false);
    });
  });
});
