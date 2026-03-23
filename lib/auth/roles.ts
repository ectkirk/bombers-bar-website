import { getFCAccessLevelByCharacterId } from '@/lib/queries/auth';
import { logger } from '@/lib/utils/logger';

// admin: ENV-controlled (ADMIN_CHARACTER_IDS); all others: DB-managed (fleet_commanders.access_level)
export const ROLES = {
  USER: 'user',
  ADMIN: 'admin',
  COUNCIL: 'Council',
  ACCOUNTANT: 'Accountant',
  OBOMBERCARE: 'OBomberCare',
  FC: 'FC',
  ELECTION_OFFICER: 'Election Officer',
} as const;

export function getAdminCharacterIds(): number[] {
  const adminIds: number[] = [];

  const singleAdminId = process.env.ADMIN_CHARACTER_ID;
  if (singleAdminId) {
    const parsed = parseInt(singleAdminId, 10);
    if (!isNaN(parsed)) {
      adminIds.push(parsed);
    }
  }

  const multipleAdminIds = process.env.ADMIN_CHARACTER_IDS || '';
  if (multipleAdminIds.trim()) {
    const parsed = multipleAdminIds
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id.length > 0)
      .map((id) => parseInt(id, 10))
      .filter((id) => !isNaN(id));

    adminIds.push(...parsed);
  }

  return [...new Set(adminIds)];
}

export function isAdmin(characterId: number | string): boolean {
  const adminIds = getAdminCharacterIds();
  const numericId = typeof characterId === 'string' ? parseInt(characterId, 10) : characterId;
  return adminIds.includes(numericId);
}

async function getFCAccessLevel(characterId: number): Promise<string | null> {
  try {
    return await getFCAccessLevelByCharacterId(characterId);
  } catch (error) {
    logger.error('Error fetching FC access level', error, { module: 'ROLES' });
    return null;
  }
}

export async function getRoles(characterId: number): Promise<string[]> {
  const roles: string[] = [ROLES.USER];

  if (isAdmin(characterId)) {
    roles.push(ROLES.ADMIN);
  }

  const accessLevel = await getFCAccessLevel(characterId);
  if (accessLevel) {
    roles.push(accessLevel);
  }

  return roles;
}

export async function hasRole(characterId: number, role: string): Promise<boolean> {
  const characterRoles = await getRoles(characterId);
  return characterRoles.includes(role);
}

export async function hasAuthorizedAccess(characterId: number): Promise<boolean> {
  // Inline to avoid circular dependency with permissions.ts
  const authorizedRoles: string[] = [ROLES.ADMIN, ROLES.COUNCIL, ROLES.ACCOUNTANT, ROLES.OBOMBERCARE, ROLES.FC, ROLES.ELECTION_OFFICER];
  const roles = await getRoles(characterId);
  return roles.some((role) => authorizedRoles.includes(role));
}

