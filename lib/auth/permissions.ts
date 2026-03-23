import { ROLES } from './roles';
import type { AuthObject } from '@/types/auth';

export const ROLE_GROUPS = {
  AUTHORIZED: [
    ROLES.ADMIN,
    ROLES.COUNCIL,
    ROLES.ACCOUNTANT,
    ROLES.OBOMBERCARE,
    ROLES.FC,
    ROLES.ELECTION_OFFICER,
  ],

  CAN_MODIFY: [ROLES.ADMIN, ROLES.COUNCIL, ROLES.ACCOUNTANT, ROLES.OBOMBERCARE],

  CAN_MANAGE_FCS: [ROLES.ADMIN, ROLES.COUNCIL],

  CAN_MANAGE_BANS: [ROLES.ADMIN, ROLES.COUNCIL],

  CAN_ACCESS_ALL_DIVISIONS: [ROLES.ADMIN, ROLES.COUNCIL, ROLES.ACCOUNTANT],

  READ_ONLY: [ROLES.FC, ROLES.ACCOUNTANT],

  CAN_EDIT_RESOURCES: [ROLES.ADMIN, ROLES.ELECTION_OFFICER],
};

export function hasAnyRole(auth: AuthObject | null, roles: string[]): boolean {
  if (!auth || !auth.roles || !Array.isArray(auth.roles)) {
    return false;
  }
  return auth.roles.some((role) => roles.includes(role));
}

export function hasAllRoles(auth: AuthObject | null, roles: string[]): boolean {
  if (!auth || !auth.roles || !Array.isArray(auth.roles)) {
    return false;
  }
  return roles.every((role) => auth.roles.includes(role));
}

export function hasRole(auth: AuthObject | null, role: string): boolean {
  if (!auth || !auth.roles || !Array.isArray(auth.roles)) {
    return false;
  }
  return auth.roles.includes(role);
}

// FC without higher roles = read-only access
export function isFCOnly(auth: AuthObject | null): boolean {
  if (!auth || !auth.roles || !Array.isArray(auth.roles)) {
    return false;
  }
  return (
    auth.roles.includes(ROLES.FC) &&
    !auth.roles.includes(ROLES.ADMIN) &&
    !auth.roles.includes(ROLES.COUNCIL) &&
    !auth.roles.includes(ROLES.ACCOUNTANT) &&
    !auth.roles.includes(ROLES.OBOMBERCARE)
  );
}

// Accountant without higher roles = read-only in processed mails
export function isAccountantOnly(auth: AuthObject | null): boolean {
  if (!auth || !auth.roles || !Array.isArray(auth.roles)) {
    return false;
  }
  return (
    auth.roles.includes(ROLES.ACCOUNTANT) &&
    !auth.roles.includes(ROLES.ADMIN) &&
    !auth.roles.includes(ROLES.COUNCIL) &&
    !auth.roles.includes(ROLES.OBOMBERCARE)
  );
}

export function isReadOnly(auth: AuthObject | null): boolean {
  return isFCOnly(auth) || isAccountantOnly(auth);
}

export function isAuthorizedRole(role: string): boolean {
  return (ROLE_GROUPS.AUTHORIZED as readonly string[]).includes(role);
}

export function canViewPrivateResources(roles: string[]): boolean {
  return roles.some((role) => (ROLE_GROUPS.AUTHORIZED as readonly string[]).includes(role));
}

export function canEditResources(roles: string[]): boolean {
  return roles.some((role) => (ROLE_GROUPS.CAN_EDIT_RESOURCES as readonly string[]).includes(role));
}

export const Permissions = {
  canAccessSystem(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.AUTHORIZED);
  },

  canManageSRP(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.CAN_MODIFY);
  },

  canViewSRP(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.AUTHORIZED);
  },

  canManageFCs(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.CAN_MANAGE_FCS);
  },

  canManageCouncil(auth: AuthObject | null): boolean {
    return hasRole(auth, ROLES.ADMIN);
  },

  canManageBans(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.CAN_MANAGE_BANS);
  },

  canManageMails(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, [ROLES.ADMIN, ROLES.COUNCIL, ROLES.OBOMBERCARE]);
  },

  canViewMails(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.AUTHORIZED);
  },

  canAccessAllDivisions(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.CAN_ACCESS_ALL_DIVISIONS);
  },

  canAccessDivision4(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.AUTHORIZED);
  },

  canViewWallet(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.AUTHORIZED);
  },

  canViewSystemStatus(auth: AuthObject | null): boolean {
    return hasRole(auth, ROLES.ADMIN);
  },

  canViewESIStatus(auth: AuthObject | null): boolean {
    return hasRole(auth, ROLES.ADMIN);
  },

  canSendMail(auth: AuthObject | null): boolean {
    return hasRole(auth, ROLES.ADMIN);
  },

  canAccessWallet(auth: AuthObject | null): boolean {
    return hasRole(auth, ROLES.ADMIN);
  },

  canManageShipTypes(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.CAN_MANAGE_FCS);
  },

  canManageFleetComposition(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.CAN_MANAGE_FCS);
  },

  canViewFleetComposition(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.AUTHORIZED);
  },

  canManageFleets(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.CAN_MANAGE_FCS);
  },

  canViewFleets(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.AUTHORIZED);
  },

  canViewPrivateResources(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.AUTHORIZED);
  },

  canEditResources(auth: AuthObject | null): boolean {
    return hasAnyRole(auth, ROLE_GROUPS.CAN_EDIT_RESOURCES);
  },
};
