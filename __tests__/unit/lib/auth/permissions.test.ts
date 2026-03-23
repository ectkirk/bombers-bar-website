import { describe, it, expect } from 'vitest';
import {
  hasAnyRole,
  hasAllRoles,
  hasRole,
  isFCOnly,
  isAccountantOnly,
  isReadOnly,
  isAuthorizedRole,
  canViewPrivateResources,
  canEditResources,
  Permissions,
  ROLE_GROUPS,
} from '@/lib/auth/permissions';
import { ROLES } from '@/lib/auth/roles';
import type { AuthObject } from '@/types/auth';

describe('Auth Permissions', () => {
  const createAuth = (roles: string[]): AuthObject =>
    ({
      characterId: 12345678,
      characterName: 'Test Character',
      roles,
    }) as AuthObject;

  describe('hasAnyRole', () => {
    it('should return true when user has one of the roles', () => {
      const auth = createAuth([ROLES.ADMIN]);
      expect(hasAnyRole(auth, [ROLES.ADMIN, ROLES.COUNCIL])).toBe(true);
    });

    it('should return true when user has multiple matching roles', () => {
      const auth = createAuth([ROLES.ADMIN, ROLES.COUNCIL]);
      expect(hasAnyRole(auth, [ROLES.ADMIN, ROLES.COUNCIL])).toBe(true);
    });

    it('should return false when user has none of the roles', () => {
      const auth = createAuth([ROLES.FC]);
      expect(hasAnyRole(auth, [ROLES.ADMIN, ROLES.COUNCIL])).toBe(false);
    });

    it('should return false for null auth', () => {
      expect(hasAnyRole(null, [ROLES.ADMIN])).toBe(false);
    });

    it('should return false for auth without roles', () => {
      const auth = { characterId: 123 } as AuthObject;
      expect(hasAnyRole(auth, [ROLES.ADMIN])).toBe(false);
    });

    it('should return false for auth with non-array roles', () => {
      const auth = { characterId: 123, roles: 'admin' } as unknown as AuthObject;
      expect(hasAnyRole(auth, [ROLES.ADMIN])).toBe(false);
    });
  });

  describe('hasAllRoles', () => {
    it('should return true when user has all roles', () => {
      const auth = createAuth([ROLES.ADMIN, ROLES.COUNCIL]);
      expect(hasAllRoles(auth, [ROLES.ADMIN, ROLES.COUNCIL])).toBe(true);
    });

    it('should return false when user is missing one role', () => {
      const auth = createAuth([ROLES.ADMIN]);
      expect(hasAllRoles(auth, [ROLES.ADMIN, ROLES.COUNCIL])).toBe(false);
    });

    it('should return true for empty roles array', () => {
      const auth = createAuth([ROLES.FC]);
      expect(hasAllRoles(auth, [])).toBe(true);
    });

    it('should return false for null auth', () => {
      expect(hasAllRoles(null, [ROLES.ADMIN])).toBe(false);
    });
  });

  describe('hasRole', () => {
    it('should return true when user has the role', () => {
      const auth = createAuth([ROLES.ADMIN]);
      expect(hasRole(auth, ROLES.ADMIN)).toBe(true);
    });

    it('should return false when user does not have the role', () => {
      const auth = createAuth([ROLES.FC]);
      expect(hasRole(auth, ROLES.ADMIN)).toBe(false);
    });

    it('should return false for null auth', () => {
      expect(hasRole(null, ROLES.ADMIN)).toBe(false);
    });
  });

  describe('isFCOnly', () => {
    it('should return true for FC without higher roles', () => {
      const auth = createAuth([ROLES.FC]);
      expect(isFCOnly(auth)).toBe(true);
    });

    it('should return false for FC with Admin role', () => {
      const auth = createAuth([ROLES.FC, ROLES.ADMIN]);
      expect(isFCOnly(auth)).toBe(false);
    });

    it('should return false for FC with Council role', () => {
      const auth = createAuth([ROLES.FC, ROLES.COUNCIL]);
      expect(isFCOnly(auth)).toBe(false);
    });

    it('should return false for FC with Accountant role', () => {
      const auth = createAuth([ROLES.FC, ROLES.ACCOUNTANT]);
      expect(isFCOnly(auth)).toBe(false);
    });

    it('should return false for FC with OBomberCare role', () => {
      const auth = createAuth([ROLES.FC, ROLES.OBOMBERCARE]);
      expect(isFCOnly(auth)).toBe(false);
    });

    it('should return false for user without FC role', () => {
      const auth = createAuth([ROLES.ADMIN]);
      expect(isFCOnly(auth)).toBe(false);
    });

    it('should return false for null auth', () => {
      expect(isFCOnly(null)).toBe(false);
    });
  });

  describe('isAccountantOnly', () => {
    it('should return true for Accountant without higher roles', () => {
      const auth = createAuth([ROLES.ACCOUNTANT]);
      expect(isAccountantOnly(auth)).toBe(true);
    });

    it('should return false for Accountant with Admin role', () => {
      const auth = createAuth([ROLES.ACCOUNTANT, ROLES.ADMIN]);
      expect(isAccountantOnly(auth)).toBe(false);
    });

    it('should return false for Accountant with Council role', () => {
      const auth = createAuth([ROLES.ACCOUNTANT, ROLES.COUNCIL]);
      expect(isAccountantOnly(auth)).toBe(false);
    });

    it('should return false for Accountant with OBomberCare role', () => {
      const auth = createAuth([ROLES.ACCOUNTANT, ROLES.OBOMBERCARE]);
      expect(isAccountantOnly(auth)).toBe(false);
    });

    it('should return false for user without Accountant role', () => {
      const auth = createAuth([ROLES.FC]);
      expect(isAccountantOnly(auth)).toBe(false);
    });

    it('should return false for null auth', () => {
      expect(isAccountantOnly(null)).toBe(false);
    });
  });

  describe('isReadOnly', () => {
    it('should return true for FC-only user', () => {
      const auth = createAuth([ROLES.FC]);
      expect(isReadOnly(auth)).toBe(true);
    });

    it('should return true for Accountant-only user', () => {
      const auth = createAuth([ROLES.ACCOUNTANT]);
      expect(isReadOnly(auth)).toBe(true);
    });

    it('should return false for Admin', () => {
      const auth = createAuth([ROLES.ADMIN]);
      expect(isReadOnly(auth)).toBe(false);
    });

    it('should return false for Council', () => {
      const auth = createAuth([ROLES.COUNCIL]);
      expect(isReadOnly(auth)).toBe(false);
    });

    it('should return false for OBomberCare', () => {
      const auth = createAuth([ROLES.OBOMBERCARE]);
      expect(isReadOnly(auth)).toBe(false);
    });
  });

  describe('isAuthorizedRole', () => {
    it('should return true for Admin', () => {
      expect(isAuthorizedRole(ROLES.ADMIN)).toBe(true);
    });

    it('should return true for Council', () => {
      expect(isAuthorizedRole(ROLES.COUNCIL)).toBe(true);
    });

    it('should return true for FC', () => {
      expect(isAuthorizedRole(ROLES.FC)).toBe(true);
    });

    it('should return false for unknown role', () => {
      expect(isAuthorizedRole('unknown')).toBe(false);
    });
  });

  describe('canViewPrivateResources', () => {
    it('should return true for authorized roles', () => {
      expect(canViewPrivateResources([ROLES.ADMIN])).toBe(true);
      expect(canViewPrivateResources([ROLES.FC])).toBe(true);
    });

    it('should return false for no roles', () => {
      expect(canViewPrivateResources([])).toBe(false);
    });

    it('should return false for unknown roles', () => {
      expect(canViewPrivateResources(['unknown'])).toBe(false);
    });
  });

  describe('canEditResources', () => {
    it('should return true for Admin', () => {
      expect(canEditResources([ROLES.ADMIN])).toBe(true);
    });

    it('should return true for Election Officer', () => {
      expect(canEditResources([ROLES.ELECTION_OFFICER])).toBe(true);
    });

    it('should return false for FC', () => {
      expect(canEditResources([ROLES.FC])).toBe(false);
    });

    it('should return false for Council', () => {
      expect(canEditResources([ROLES.COUNCIL])).toBe(false);
    });
  });

  describe('Permissions object', () => {
    describe('canAccessSystem', () => {
      it('should return true for authorized users', () => {
        const auth = createAuth([ROLES.FC]);
        expect(Permissions.canAccessSystem(auth)).toBe(true);
      });

      it('should return false for unauthorized users', () => {
        const auth = createAuth([]);
        expect(Permissions.canAccessSystem(auth)).toBe(false);
      });
    });

    describe('canManageSRP', () => {
      it('should return true for Admin', () => {
        const auth = createAuth([ROLES.ADMIN]);
        expect(Permissions.canManageSRP(auth)).toBe(true);
      });

      it('should return true for OBomberCare', () => {
        const auth = createAuth([ROLES.OBOMBERCARE]);
        expect(Permissions.canManageSRP(auth)).toBe(true);
      });

      it('should return false for FC-only', () => {
        const auth = createAuth([ROLES.FC]);
        expect(Permissions.canManageSRP(auth)).toBe(false);
      });
    });

    describe('canViewSRP', () => {
      it('should return true for FC', () => {
        const auth = createAuth([ROLES.FC]);
        expect(Permissions.canViewSRP(auth)).toBe(true);
      });
    });

    describe('canManageFCs', () => {
      it('should return true for Admin', () => {
        const auth = createAuth([ROLES.ADMIN]);
        expect(Permissions.canManageFCs(auth)).toBe(true);
      });

      it('should return true for Council', () => {
        const auth = createAuth([ROLES.COUNCIL]);
        expect(Permissions.canManageFCs(auth)).toBe(true);
      });

      it('should return false for OBomberCare', () => {
        const auth = createAuth([ROLES.OBOMBERCARE]);
        expect(Permissions.canManageFCs(auth)).toBe(false);
      });
    });

    describe('canManageCouncil', () => {
      it('should return true for Admin only', () => {
        const auth = createAuth([ROLES.ADMIN]);
        expect(Permissions.canManageCouncil(auth)).toBe(true);
      });

      it('should return false for Council', () => {
        const auth = createAuth([ROLES.COUNCIL]);
        expect(Permissions.canManageCouncil(auth)).toBe(false);
      });
    });

    describe('canManageBans', () => {
      it('should return true for Admin', () => {
        const auth = createAuth([ROLES.ADMIN]);
        expect(Permissions.canManageBans(auth)).toBe(true);
      });

      it('should return true for Council', () => {
        const auth = createAuth([ROLES.COUNCIL]);
        expect(Permissions.canManageBans(auth)).toBe(true);
      });

      it('should return false for FC', () => {
        const auth = createAuth([ROLES.FC]);
        expect(Permissions.canManageBans(auth)).toBe(false);
      });
    });

    describe('canAccessAllDivisions', () => {
      it('should return true for Accountant', () => {
        const auth = createAuth([ROLES.ACCOUNTANT]);
        expect(Permissions.canAccessAllDivisions(auth)).toBe(true);
      });

      it('should return false for FC', () => {
        const auth = createAuth([ROLES.FC]);
        expect(Permissions.canAccessAllDivisions(auth)).toBe(false);
      });
    });

    describe('canViewSystemStatus', () => {
      it('should return true for Admin only', () => {
        const auth = createAuth([ROLES.ADMIN]);
        expect(Permissions.canViewSystemStatus(auth)).toBe(true);
      });

      it('should return false for Council', () => {
        const auth = createAuth([ROLES.COUNCIL]);
        expect(Permissions.canViewSystemStatus(auth)).toBe(false);
      });
    });
  });

  describe('ROLE_GROUPS', () => {
    it('should include all expected authorized roles', () => {
      expect(ROLE_GROUPS.AUTHORIZED).toContain(ROLES.ADMIN);
      expect(ROLE_GROUPS.AUTHORIZED).toContain(ROLES.COUNCIL);
      expect(ROLE_GROUPS.AUTHORIZED).toContain(ROLES.ACCOUNTANT);
      expect(ROLE_GROUPS.AUTHORIZED).toContain(ROLES.OBOMBERCARE);
      expect(ROLE_GROUPS.AUTHORIZED).toContain(ROLES.FC);
    });

    it('should include correct modify roles', () => {
      expect(ROLE_GROUPS.CAN_MODIFY).toContain(ROLES.ADMIN);
      expect(ROLE_GROUPS.CAN_MODIFY).toContain(ROLES.COUNCIL);
      expect(ROLE_GROUPS.CAN_MODIFY).toContain(ROLES.OBOMBERCARE);
      expect(ROLE_GROUPS.CAN_MODIFY).not.toContain(ROLES.FC);
    });

    it('should include correct FC management roles', () => {
      expect(ROLE_GROUPS.CAN_MANAGE_FCS).toContain(ROLES.ADMIN);
      expect(ROLE_GROUPS.CAN_MANAGE_FCS).toContain(ROLES.COUNCIL);
      expect(ROLE_GROUPS.CAN_MANAGE_FCS).not.toContain(ROLES.OBOMBERCARE);
    });
  });
});
