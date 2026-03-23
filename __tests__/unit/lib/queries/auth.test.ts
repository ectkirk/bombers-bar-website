import { describe, it, expect, afterEach, afterAll } from 'vitest';
import { queryRaw } from '@/lib/db';
import {
  findUserByCharacterId,
  upsertUserOnLogin,
  getAdminToken,
  upsertAdminToken,
  deleteAdminToken,
  getFCAccessLevelByCharacterId,
  findFCByCharacterId,
  findFCById,
  listFleetCommanders,
  createFleetCommander,
  updateFleetCommander,
  softDeleteFleetCommander,
} from '@/lib/queries/auth';
import type { UserRow, FleetCommanderRow } from '@/lib/queries/auth';

const TEST_PREFIX = 'AuthQueryTest_';
const TEST_TIMESTAMP = Date.now();

function uniqueCharacterId(): number {
  return Math.floor(900000000 + Math.random() * 99999999);
}

function uniqueTokenKey(): string {
  return `${TEST_PREFIX}token_${TEST_TIMESTAMP}_${Math.random().toString(36).slice(2, 8)}`;
}

function uniqueFCName(): string {
  return `${TEST_PREFIX}FC_${TEST_TIMESTAMP}_${Math.random().toString(36).slice(2, 8)}`;
}

async function deleteTestUsers(): Promise<void> {
  await queryRaw(`DELETE FROM bb.users WHERE character_name LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function deleteTestTokens(): Promise<void> {
  await queryRaw(`DELETE FROM bb.admin_tokens WHERE key LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function deleteTestFCs(): Promise<void> {
  await queryRaw(`DELETE FROM bb.fleet_commanders WHERE main_character_name LIKE $1`, [
    `${TEST_PREFIX}%`,
  ]);
}

async function createTestUser(characterId: number, characterName: string): Promise<UserRow> {
  return upsertUserOnLogin(
    characterId,
    characterName,
    98000001,
    'Test Corp',
    99000001,
    'Test Alliance'
  );
}

async function createTestFC(params: {
  mainCharacterId?: number;
  mainCharacterName?: string;
  status?: string;
  rank?: string;
  accessLevel?: string | null;
  bbCorpAltId?: number | null;
  bbCorpAltName?: string | null;
}): Promise<FleetCommanderRow> {
  return createFleetCommander({
    main_character_id: params.mainCharacterId ?? uniqueCharacterId(),
    main_character_name: params.mainCharacterName ?? uniqueFCName(),
    status: params.status ?? 'Active',
    rank: params.rank ?? 'Junior FC',
    access_level: params.accessLevel ?? 'FC',
    bb_corp_alt_id: params.bbCorpAltId ?? null,
    bb_corp_alt_name: params.bbCorpAltName ?? null,
  });
}

describe('Auth Queries', () => {
  afterEach(async () => {
    await deleteTestUsers();
    await deleteTestTokens();
    await deleteTestFCs();
  });

  afterAll(async () => {
    await deleteTestUsers();
    await deleteTestTokens();
    await deleteTestFCs();
  });

  describe('findUserByCharacterId', () => {
    it('should return user when found', async () => {
      const characterId = uniqueCharacterId();
      const characterName = `${TEST_PREFIX}User_Find`;

      await createTestUser(characterId, characterName);

      const user = await findUserByCharacterId(characterId);

      expect(user).not.toBeNull();
      expect(user?.character_name).toBe(characterName);
      expect(Number(user?.character_id)).toBe(characterId);
    });

    it('should return null when user not found', async () => {
      const nonExistentId = 999999999;
      const user = await findUserByCharacterId(nonExistentId);

      expect(user).toBeNull();
    });
  });

  describe('upsertUserOnLogin', () => {
    it('should create new user on first login', async () => {
      const characterId = uniqueCharacterId();
      const characterName = `${TEST_PREFIX}User_New`;

      const user = await upsertUserOnLogin(
        characterId,
        characterName,
        98000001,
        'Test Corp',
        99000001,
        'Test Alliance'
      );

      expect(user).not.toBeNull();
      expect(user.character_name).toBe(characterName);
      expect(Number(user.character_id)).toBe(characterId);
      expect(user.login_count).toBe(1);
      expect(user.corporation_name).toBe('Test Corp');
      expect(user.alliance_name).toBe('Test Alliance');
    });

    it('should update user and increment login count on subsequent login', async () => {
      const characterId = uniqueCharacterId();
      const characterName = `${TEST_PREFIX}User_Update`;

      const firstLogin = await upsertUserOnLogin(
        characterId,
        characterName,
        98000001,
        'Test Corp',
        99000001,
        'Test Alliance'
      );

      expect(firstLogin.login_count).toBe(1);

      const secondLogin = await upsertUserOnLogin(
        characterId,
        characterName,
        98000002,
        'New Corp',
        99000002,
        'New Alliance'
      );

      expect(secondLogin.login_count).toBe(2);
      expect(secondLogin.corporation_name).toBe('New Corp');
      expect(secondLogin.alliance_name).toBe('New Alliance');
    });

    it('should handle null corporation and alliance', async () => {
      const characterId = uniqueCharacterId();
      const characterName = `${TEST_PREFIX}User_NullCorp`;

      const user = await upsertUserOnLogin(characterId, characterName, null, null, null, null);

      expect(user).not.toBeNull();
      expect(user.corporation_id).toBeNull();
      expect(user.corporation_name).toBeNull();
      expect(user.alliance_id).toBeNull();
      expect(user.alliance_name).toBeNull();
    });
  });

  describe('getAdminToken', () => {
    it('should return token when found', async () => {
      const key = uniqueTokenKey();
      const tokenValue = 'test-token-value-12345';

      await upsertAdminToken(key, tokenValue);

      const result = await getAdminToken(key);

      expect(result).toBe(tokenValue);
    });

    it('should return null when token not found', async () => {
      const result = await getAdminToken('nonexistent_token_key');

      expect(result).toBeNull();
    });
  });

  describe('upsertAdminToken', () => {
    it('should create new token', async () => {
      const key = uniqueTokenKey();
      const tokenValue = 'new-token-value';

      await upsertAdminToken(key, tokenValue);

      const result = await getAdminToken(key);
      expect(result).toBe(tokenValue);
    });

    it('should update existing token', async () => {
      const key = uniqueTokenKey();
      const originalValue = 'original-token';
      const updatedValue = 'updated-token';

      await upsertAdminToken(key, originalValue);
      await upsertAdminToken(key, updatedValue);

      const result = await getAdminToken(key);
      expect(result).toBe(updatedValue);
    });
  });

  describe('deleteAdminToken', () => {
    it('should delete existing token', async () => {
      const key = uniqueTokenKey();
      await upsertAdminToken(key, 'token-to-delete');

      await deleteAdminToken(key);

      const result = await getAdminToken(key);
      expect(result).toBeNull();
    });

    it('should not throw when deleting non-existent token', async () => {
      await expect(deleteAdminToken('nonexistent_delete_key')).resolves.not.toThrow();
    });
  });

  describe('getFCAccessLevelByCharacterId', () => {
    it('should return access level for active FC by main character ID', async () => {
      const characterId = uniqueCharacterId();
      await createTestFC({
        mainCharacterId: characterId,
        accessLevel: 'Council',
        status: 'Active',
      });

      const accessLevel = await getFCAccessLevelByCharacterId(characterId);

      expect(accessLevel).toBe('Council');
    });

    it('should return access level for active FC by BB corp alt ID', async () => {
      const altCharacterId = uniqueCharacterId();
      await createTestFC({
        bbCorpAltId: altCharacterId,
        bbCorpAltName: `${TEST_PREFIX}Alt`,
        accessLevel: 'Accountant',
        status: 'Active',
      });

      const accessLevel = await getFCAccessLevelByCharacterId(altCharacterId);

      expect(accessLevel).toBe('Accountant');
    });

    it('should return null for inactive FC', async () => {
      const characterId = uniqueCharacterId();
      await createTestFC({
        mainCharacterId: characterId,
        accessLevel: 'FC',
        status: 'Inactive',
      });

      const accessLevel = await getFCAccessLevelByCharacterId(characterId);

      expect(accessLevel).toBeNull();
    });

    it('should return null for non-existent FC', async () => {
      const accessLevel = await getFCAccessLevelByCharacterId(999999999);

      expect(accessLevel).toBeNull();
    });
  });

  describe('findFCByCharacterId', () => {
    it('should find FC by main character ID', async () => {
      const characterId = uniqueCharacterId();
      const fcName = uniqueFCName();
      await createTestFC({
        mainCharacterId: characterId,
        mainCharacterName: fcName,
        status: 'Active',
      });

      const fc = await findFCByCharacterId(characterId);

      expect(fc).not.toBeNull();
      expect(fc?.main_character_name).toBe(fcName);
    });

    it('should find FC by BB corp alt ID', async () => {
      const mainId = uniqueCharacterId();
      const altId = uniqueCharacterId();
      const fcName = uniqueFCName();
      await createTestFC({
        mainCharacterId: mainId,
        mainCharacterName: fcName,
        bbCorpAltId: altId,
        bbCorpAltName: `${TEST_PREFIX}AltFind`,
        status: 'Active',
      });

      const fc = await findFCByCharacterId(altId);

      expect(fc).not.toBeNull();
      expect(fc?.main_character_name).toBe(fcName);
      expect(Number(fc?.bb_corp_alt_id)).toBe(altId);
    });

    it('should return null for deleted FC', async () => {
      const characterId = uniqueCharacterId();
      await createTestFC({
        mainCharacterId: characterId,
        status: 'Deleted',
      });

      const fc = await findFCByCharacterId(characterId);

      expect(fc).toBeNull();
    });

    it('should return null when FC not found', async () => {
      const fc = await findFCByCharacterId(999999999);

      expect(fc).toBeNull();
    });
  });

  describe('findFCById', () => {
    it('should find FC by ID', async () => {
      const fcName = uniqueFCName();
      const created = await createTestFC({
        mainCharacterName: fcName,
      });

      const fc = await findFCById(created.id);

      expect(fc).not.toBeNull();
      expect(fc?.id).toBe(created.id);
      expect(fc?.main_character_name).toBe(fcName);
    });

    it('should find even deleted FC by ID', async () => {
      const created = await createTestFC({
        status: 'Deleted',
      });

      const fc = await findFCById(created.id);

      expect(fc).not.toBeNull();
      expect(fc?.status).toBe('Deleted');
    });

    it('should return null when ID not found', async () => {
      const fc = await findFCById(999999999);

      expect(fc).toBeNull();
    });
  });

  describe('listFleetCommanders', () => {
    it('should list all non-deleted FCs', async () => {
      const fc1Name = uniqueFCName();
      const fc2Name = uniqueFCName();

      await createTestFC({ mainCharacterName: fc1Name, status: 'Active' });
      await createTestFC({ mainCharacterName: fc2Name, status: 'Active' });
      await createTestFC({ status: 'Deleted' });

      const result = await listFleetCommanders();

      const testFcs = result.fcs.filter((fc) => fc.main_character_name.startsWith(TEST_PREFIX));
      expect(testFcs.length).toBeGreaterThanOrEqual(2);
      expect(testFcs.some((fc) => fc.main_character_name === fc1Name)).toBe(true);
      expect(testFcs.some((fc) => fc.main_character_name === fc2Name)).toBe(true);
    });

    it('should filter by status', async () => {
      const activeName = uniqueFCName();
      const inactiveName = uniqueFCName();

      await createTestFC({ mainCharacterName: activeName, status: 'Active' });
      await createTestFC({ mainCharacterName: inactiveName, status: 'Inactive' });

      const result = await listFleetCommanders({ status: 'Active' });

      const testFcs = result.fcs.filter((fc) => fc.main_character_name.startsWith(TEST_PREFIX));
      expect(testFcs.every((fc) => fc.status === 'Active')).toBe(true);
      expect(testFcs.some((fc) => fc.main_character_name === activeName)).toBe(true);
      expect(testFcs.some((fc) => fc.main_character_name === inactiveName)).toBe(false);
    });

    it('should filter by rank', async () => {
      const juniorName = uniqueFCName();
      const seniorName = uniqueFCName();

      await createTestFC({ mainCharacterName: juniorName, rank: 'Junior FC' });
      await createTestFC({ mainCharacterName: seniorName, rank: 'Senior FC' });

      const result = await listFleetCommanders({ rank: 'Junior FC' });

      const testFcs = result.fcs.filter((fc) => fc.main_character_name.startsWith(TEST_PREFIX));
      expect(testFcs.every((fc) => fc.rank === 'Junior FC')).toBe(true);
    });

    it('should search by character name', async () => {
      const searchTerm = `SearchMe_${TEST_TIMESTAMP}`;
      const matchingName = `${TEST_PREFIX}${searchTerm}`;
      const nonMatchingName = uniqueFCName();

      await createTestFC({ mainCharacterName: matchingName });
      await createTestFC({ mainCharacterName: nonMatchingName });

      const result = await listFleetCommanders({ search: searchTerm });

      expect(result.fcs.some((fc) => fc.main_character_name === matchingName)).toBe(true);
      expect(result.fcs.some((fc) => fc.main_character_name === nonMatchingName)).toBe(false);
    });

    it('should search by notes', async () => {
      const searchTerm = `UniqueNote_${TEST_TIMESTAMP}`;
      const fcWithNote = uniqueFCName();

      const created = await createTestFC({ mainCharacterName: fcWithNote });
      await updateFleetCommander({ id: created.id, notes: searchTerm });

      const result = await listFleetCommanders({ search: searchTerm });

      expect(result.fcs.some((fc) => fc.main_character_name === fcWithNote)).toBe(true);
    });

    it('should apply pagination', async () => {
      const fc1Name = `${TEST_PREFIX}Paginate_A_${TEST_TIMESTAMP}`;
      const fc2Name = `${TEST_PREFIX}Paginate_B_${TEST_TIMESTAMP}`;
      const fc3Name = `${TEST_PREFIX}Paginate_C_${TEST_TIMESTAMP}`;

      await createTestFC({ mainCharacterName: fc1Name });
      await createTestFC({ mainCharacterName: fc2Name });
      await createTestFC({ mainCharacterName: fc3Name });

      const page1 = await listFleetCommanders({ limit: 2, offset: 0 });
      const page2 = await listFleetCommanders({ limit: 2, offset: 2 });

      expect(page1.fcs.length).toBeLessThanOrEqual(2);
      expect(page1.total).toBeGreaterThanOrEqual(3);

      const allIds = [...page1.fcs, ...page2.fcs].map((fc) => fc.id);
      const uniqueIds = new Set(allIds);
      expect(uniqueIds.size).toBe(allIds.length);
    });

    it('should return correct total count', async () => {
      await createTestFC({ status: 'Active' });
      await createTestFC({ status: 'Active' });

      const result = await listFleetCommanders({ limit: 1 });

      expect(result.total).toBeGreaterThanOrEqual(2);
      expect(result.fcs.length).toBe(1);
    });

    it('should return empty results when no matches', async () => {
      const result = await listFleetCommanders({
        search: 'NonExistentSearchTerm_xyz_12345',
      });

      expect(result.fcs).toEqual([]);
      expect(result.total).toBe(0);
    });
  });

  describe('createFleetCommander', () => {
    it('should create new FC with all fields', async () => {
      const characterId = uniqueCharacterId();
      const fcName = uniqueFCName();
      const altId = uniqueCharacterId();

      const fc = await createFleetCommander({
        main_character_id: characterId,
        main_character_name: fcName,
        status: 'Active',
        rank: 'Senior FC',
        access_level: 'Council',
        bb_corp_alt_id: altId,
        bb_corp_alt_name: `${TEST_PREFIX}Alt`,
        additional_alts: [{ id: 123, name: 'Another Alt' }],
        notes: 'Test notes',
      });

      expect(fc.id).toBeGreaterThan(0);
      expect(fc.main_character_name).toBe(fcName);
      expect(Number(fc.main_character_id)).toBe(characterId);
      expect(fc.status).toBe('Active');
      expect(fc.rank).toBe('Senior FC');
      expect(fc.access_level).toBe('Council');
      expect(Number(fc.bb_corp_alt_id)).toBe(altId);
      expect(fc.notes).toBe('Test notes');
    });

    it('should create FC with minimal fields', async () => {
      const characterId = uniqueCharacterId();
      const fcName = uniqueFCName();

      const fc = await createFleetCommander({
        main_character_id: characterId,
        main_character_name: fcName,
        status: 'Active',
        rank: 'Junior FC',
      });

      expect(fc.id).toBeGreaterThan(0);
      expect(fc.main_character_name).toBe(fcName);
      expect(fc.bb_corp_alt_id).toBeNull();
      expect(fc.access_level).toBeNull();
    });
  });

  describe('updateFleetCommander', () => {
    it('should update single field', async () => {
      const fc = await createTestFC({});

      const updated = await updateFleetCommander({
        id: fc.id,
        status: 'Inactive',
      });

      expect(updated).not.toBeNull();
      expect(updated?.status).toBe('Inactive');
      expect(updated?.rank).toBe(fc.rank);
    });

    it('should update multiple fields', async () => {
      const fc = await createTestFC({});
      const newName = uniqueFCName();

      const updated = await updateFleetCommander({
        id: fc.id,
        main_character_name: newName,
        rank: 'Senior FC',
        access_level: 'Accountant',
        notes: 'Updated notes',
      });

      expect(updated).not.toBeNull();
      expect(updated?.main_character_name).toBe(newName);
      expect(updated?.rank).toBe('Senior FC');
      expect(updated?.access_level).toBe('Accountant');
      expect(updated?.notes).toBe('Updated notes');
    });

    it('should update bb corp alt fields', async () => {
      const fc = await createTestFC({});
      const newAltId = uniqueCharacterId();
      const newAltName = `${TEST_PREFIX}NewAlt`;

      const updated = await updateFleetCommander({
        id: fc.id,
        bb_corp_alt_id: newAltId,
        bb_corp_alt_name: newAltName,
      });

      expect(updated).not.toBeNull();
      expect(Number(updated?.bb_corp_alt_id)).toBe(newAltId);
      expect(updated?.bb_corp_alt_name).toBe(newAltName);
    });

    it('should update additional_alts', async () => {
      const fc = await createTestFC({});
      const newAlts = [
        { id: 111, name: 'Alt1' },
        { id: 222, name: 'Alt2' },
      ];

      const updated = await updateFleetCommander({
        id: fc.id,
        additional_alts: newAlts,
      });

      expect(updated).not.toBeNull();
      expect(updated?.additional_alts).toEqual(newAlts);
    });

    it('should set updated_at timestamp', async () => {
      const fc = await createTestFC({});
      const originalUpdatedAt = fc.updated_at;

      await new Promise((resolve) => setTimeout(resolve, 10));

      const updated = await updateFleetCommander({
        id: fc.id,
        notes: 'Trigger update',
      });

      expect(updated?.updated_at).not.toBeNull();
      if (originalUpdatedAt && updated?.updated_at) {
        expect(updated.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
      }
    });

    it('should return null for non-existent FC', async () => {
      const result = await updateFleetCommander({
        id: 999999999,
        status: 'Active',
      });

      expect(result).toBeNull();
    });

    it('should clear nullable fields when set to null', async () => {
      const fc = await createTestFC({
        bbCorpAltId: uniqueCharacterId(),
        bbCorpAltName: `${TEST_PREFIX}ToClear`,
        accessLevel: 'FC',
      });

      const updated = await updateFleetCommander({
        id: fc.id,
        bb_corp_alt_id: null,
        bb_corp_alt_name: null,
        access_level: null,
      });

      expect(updated?.bb_corp_alt_id).toBeNull();
      expect(updated?.bb_corp_alt_name).toBeNull();
      expect(updated?.access_level).toBeNull();
    });
  });

  describe('softDeleteFleetCommander', () => {
    it('should set status to Deleted', async () => {
      const fc = await createTestFC({ status: 'Active' });

      const deleted = await softDeleteFleetCommander(fc.id);

      expect(deleted).not.toBeNull();
      expect(deleted?.status).toBe('Deleted');
    });

    it('should update the updated_at timestamp', async () => {
      const fc = await createTestFC({});
      const originalUpdatedAt = fc.updated_at;

      await new Promise((resolve) => setTimeout(resolve, 10));

      const deleted = await softDeleteFleetCommander(fc.id);

      if (originalUpdatedAt && deleted?.updated_at) {
        expect(deleted.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
      }
    });

    it('should return null for non-existent FC', async () => {
      const result = await softDeleteFleetCommander(999999999);

      expect(result).toBeNull();
    });

    it('should make FC no longer appear in findFCByCharacterId', async () => {
      const characterId = uniqueCharacterId();
      const fc = await createTestFC({
        mainCharacterId: characterId,
        status: 'Active',
      });

      await softDeleteFleetCommander(fc.id);

      const found = await findFCByCharacterId(characterId);
      expect(found).toBeNull();
    });

    it('should exclude deleted FC from listFleetCommanders', async () => {
      const fcName = uniqueFCName();
      const fc = await createTestFC({ mainCharacterName: fcName, status: 'Active' });

      await softDeleteFleetCommander(fc.id);

      const result = await listFleetCommanders();
      expect(result.fcs.some((f) => f.id === fc.id)).toBe(false);
    });
  });
});
