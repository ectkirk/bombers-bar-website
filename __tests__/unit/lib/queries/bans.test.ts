import { describe, it, expect, afterEach, afterAll } from 'vitest';
import { queryRaw } from '@/lib/db';
import {
  findBans,
  findBanById,
  findBanByEsiId,
  findBanByName,
  findBannedByEsiIds,
  findBannedByNames,
  findAllBans,
  createBan,
  updateBan,
  deleteBan,
  upsertBan,
  removeBanByName,
  BanRow,
} from '@/lib/queries/bans';

const TEST_PREFIX = 'BanQueryTest_';
const TEST_TIMESTAMP = Date.now();

function uniqueBanName(): string {
  return `${TEST_PREFIX}${TEST_TIMESTAMP}_${Math.random().toString(36).slice(2, 8)}`;
}

function uniqueEsiId(): number {
  return Math.floor(900000000 + Math.random() * 99999999);
}

async function deleteTestBans(): Promise<void> {
  await queryRaw(`DELETE FROM bb.ban_list WHERE name LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function findBanDirectly(id: number): Promise<BanRow | null> {
  const result = await queryRaw<BanRow>(
    `SELECT id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
            banned_by, reason, ban_date, created_at, updated_at
     FROM bb.ban_list WHERE id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

describe('Bans Query Functions', () => {
  afterEach(async () => {
    await deleteTestBans();
  });

  afterAll(async () => {
    await deleteTestBans();
  });

  describe('createBan', () => {
    it('should create a new ban with all fields', async () => {
      const name = uniqueBanName();
      const esiId = uniqueEsiId();
      const banDate = new Date('2025-01-15');

      const ban = await createBan({
        name,
        esi_id: esiId,
        type: 'character',
        bb_banned: true,
        xup_banned: false,
        hk_banned: true,
        banned_by: 'TestAdmin',
        reason: 'Test reason',
        ban_date: banDate,
      });

      expect(ban.id).toBeGreaterThan(0);
      expect(ban.name).toBe(name);
      expect(ban.esi_id).toBe(String(esiId));
      expect(ban.type).toBe('character');
      expect(ban.bb_banned).toBe(true);
      expect(ban.xup_banned).toBe(false);
      expect(ban.hk_banned).toBe(true);
      expect(ban.banned_by).toBe('TestAdmin');
      expect(ban.reason).toBe('Test reason');
      expect(ban.created_at).not.toBeNull();
      expect(ban.updated_at).not.toBeNull();
    });

    it('should create a ban with minimal fields', async () => {
      const name = uniqueBanName();

      const ban = await createBan({
        name,
        type: 'corporation',
      });

      expect(ban.id).toBeGreaterThan(0);
      expect(ban.name).toBe(name);
      expect(ban.esi_id).toBeNull();
      expect(ban.type).toBe('corporation');
      expect(ban.bb_banned).toBe(false);
      expect(ban.xup_banned).toBe(false);
      expect(ban.hk_banned).toBe(false);
      expect(ban.banned_by).toBeNull();
      expect(ban.reason).toBeNull();
    });

    it('should use current date as default ban_date', async () => {
      const name = uniqueBanName();

      const ban = await createBan({
        name,
        type: 'character',
        bb_banned: true,
      });

      expect(ban.ban_date).not.toBeNull();
      if (ban.ban_date) {
        const today = new Date();
        const banDateStr = ban.ban_date.toISOString().slice(0, 10);
        const todayStr = today.toISOString().slice(0, 10);
        expect(banDateStr).toBe(todayStr);
      }
    });
  });

  describe('findBanById', () => {
    it('should return ban when found by id', async () => {
      const name = uniqueBanName();
      const created = await createBan({
        name,
        type: 'character',
        bb_banned: true,
        reason: 'Find by ID test',
      });

      const found = await findBanById(created.id);

      expect(found).not.toBeNull();
      expect(found?.id).toBe(created.id);
      expect(found?.name).toBe(name);
      expect(found?.reason).toBe('Find by ID test');
    });

    it('should return null when ban not found', async () => {
      const found = await findBanById(999999999);

      expect(found).toBeNull();
    });
  });

  describe('findBanByEsiId', () => {
    it('should return ban when found by esi_id and bb_banned', async () => {
      const name = uniqueBanName();
      const esiId = uniqueEsiId();
      await createBan({
        name,
        esi_id: esiId,
        type: 'character',
        bb_banned: true,
      });

      const found = await findBanByEsiId(esiId, 'bb');

      expect(found).not.toBeNull();
      expect(found?.esi_id).toBe(String(esiId));
      expect(found?.name).toBe(name);
    });

    it('should return ban when found by esi_id and xup_banned', async () => {
      const name = uniqueBanName();
      const esiId = uniqueEsiId();
      await createBan({
        name,
        esi_id: esiId,
        type: 'character',
        xup_banned: true,
      });

      const found = await findBanByEsiId(esiId, 'xup');

      expect(found).not.toBeNull();
      expect(found?.xup_banned).toBe(true);
    });

    it('should return ban when found by esi_id and hk_banned', async () => {
      const name = uniqueBanName();
      const esiId = uniqueEsiId();
      await createBan({
        name,
        esi_id: esiId,
        type: 'character',
        hk_banned: true,
      });

      const found = await findBanByEsiId(esiId, 'hk');

      expect(found).not.toBeNull();
      expect(found?.hk_banned).toBe(true);
    });

    it('should return null when esi_id exists but wrong ban type', async () => {
      const esiId = uniqueEsiId();
      await createBan({
        name: uniqueBanName(),
        esi_id: esiId,
        type: 'character',
        bb_banned: true,
        xup_banned: false,
      });

      const found = await findBanByEsiId(esiId, 'xup');

      expect(found).toBeNull();
    });

    it('should return null when esi_id not found', async () => {
      const found = await findBanByEsiId(999999999, 'bb');

      expect(found).toBeNull();
    });
  });

  describe('findBanByName', () => {
    it('should return ban when found by name (case-insensitive)', async () => {
      const name = uniqueBanName();
      await createBan({
        name,
        type: 'character',
        bb_banned: true,
      });

      const found = await findBanByName(name.toLowerCase(), 'bb');

      expect(found).not.toBeNull();
      expect(found?.name).toBe(name);
    });

    it('should return ban when found by name with different case', async () => {
      const name = uniqueBanName();
      await createBan({
        name,
        type: 'character',
        xup_banned: true,
      });

      const found = await findBanByName(name.toUpperCase(), 'xup');

      expect(found).not.toBeNull();
      expect(found?.xup_banned).toBe(true);
    });

    it('should return null when name exists but wrong ban type', async () => {
      const name = uniqueBanName();
      await createBan({
        name,
        type: 'character',
        bb_banned: true,
        hk_banned: false,
      });

      const found = await findBanByName(name, 'hk');

      expect(found).toBeNull();
    });

    it('should return null when name not found', async () => {
      const found = await findBanByName('NonExistentBan_xyz_12345', 'bb');

      expect(found).toBeNull();
    });
  });

  describe('findBannedByEsiIds', () => {
    it('should return all matching bans', async () => {
      const esiId1 = uniqueEsiId();
      const esiId2 = uniqueEsiId();
      const esiId3 = uniqueEsiId();

      await createBan({ name: uniqueBanName(), esi_id: esiId1, type: 'character', bb_banned: true });
      await createBan({ name: uniqueBanName(), esi_id: esiId2, type: 'character', bb_banned: true });
      await createBan({
        name: uniqueBanName(),
        esi_id: esiId3,
        type: 'character',
        bb_banned: false,
        xup_banned: true,
      });

      const found = await findBannedByEsiIds([esiId1, esiId2, esiId3], 'bb');

      expect(found.length).toBe(2);
      const foundEsiIds = found.map((b) => b.esi_id);
      expect(foundEsiIds).toContain(String(esiId1));
      expect(foundEsiIds).toContain(String(esiId2));
      expect(foundEsiIds).not.toContain(String(esiId3));
    });

    it('should return empty array when no matches', async () => {
      const found = await findBannedByEsiIds([999999997, 999999998, 999999999], 'bb');

      expect(found).toEqual([]);
    });

    it('should return empty array for empty input', async () => {
      const found = await findBannedByEsiIds([], 'bb');

      expect(found).toEqual([]);
    });

    it('should handle mixed results - some found, some not', async () => {
      const esiIdExists = uniqueEsiId();
      const esiIdNotExists = uniqueEsiId();

      await createBan({
        name: uniqueBanName(),
        esi_id: esiIdExists,
        type: 'character',
        xup_banned: true,
      });

      const found = await findBannedByEsiIds([esiIdExists, esiIdNotExists], 'xup');

      expect(found.length).toBe(1);
      expect(found[0].esi_id).toBe(String(esiIdExists));
    });
  });

  describe('findBannedByNames', () => {
    it('should return all matching bans (case-insensitive)', async () => {
      const name1 = uniqueBanName();
      const name2 = uniqueBanName();

      await createBan({ name: name1, type: 'character', bb_banned: true });
      await createBan({ name: name2, type: 'corporation', bb_banned: true });

      const found = await findBannedByNames([name1.toUpperCase(), name2.toLowerCase()], 'bb');

      expect(found.length).toBe(2);
      const foundNames = found.map((b) => b.name.toLowerCase());
      expect(foundNames).toContain(name1.toLowerCase());
      expect(foundNames).toContain(name2.toLowerCase());
    });

    it('should return empty array when no matches', async () => {
      const found = await findBannedByNames(['NonExistent1', 'NonExistent2'], 'bb');

      expect(found).toEqual([]);
    });

    it('should return empty array for empty input', async () => {
      const found = await findBannedByNames([], 'bb');

      expect(found).toEqual([]);
    });

    it('should handle mixed results', async () => {
      const existingName = uniqueBanName();
      const nonExistingName = 'NonExistent_xyz_' + Date.now();

      await createBan({ name: existingName, type: 'character', hk_banned: true });

      const found = await findBannedByNames([existingName, nonExistingName], 'hk');

      expect(found.length).toBe(1);
      expect(found[0].name).toBe(existingName);
    });
  });

  describe('findAllBans', () => {
    it('should return all bb_banned entries', async () => {
      const bbName = uniqueBanName();
      const xupName = uniqueBanName();

      await createBan({ name: bbName, type: 'character', bb_banned: true });
      await createBan({ name: xupName, type: 'character', xup_banned: true, bb_banned: false });

      const bans = await findAllBans('bb');

      const testBans = bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      expect(testBans.some((b) => b.name === bbName)).toBe(true);
      expect(testBans.some((b) => b.name === xupName)).toBe(false);
    });

    it('should return all xup_banned entries', async () => {
      const xupName = uniqueBanName();

      await createBan({ name: xupName, type: 'character', xup_banned: true });

      const bans = await findAllBans('xup');

      const testBans = bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      expect(testBans.some((b) => b.name === xupName)).toBe(true);
    });

    it('should return all hk_banned entries', async () => {
      const hkName = uniqueBanName();

      await createBan({ name: hkName, type: 'character', hk_banned: true });

      const bans = await findAllBans('hk');

      const testBans = bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      expect(testBans.some((b) => b.name === hkName)).toBe(true);
    });

    it('should return all banned entries when type is "all"', async () => {
      const bbName = uniqueBanName();
      const xupName = uniqueBanName();
      const hkName = uniqueBanName();

      await createBan({ name: bbName, type: 'character', bb_banned: true });
      await createBan({ name: xupName, type: 'character', xup_banned: true });
      await createBan({ name: hkName, type: 'character', hk_banned: true });

      const bans = await findAllBans('all');

      const testBans = bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      expect(testBans.length).toBeGreaterThanOrEqual(3);
      expect(testBans.some((b) => b.name === bbName)).toBe(true);
      expect(testBans.some((b) => b.name === xupName)).toBe(true);
      expect(testBans.some((b) => b.name === hkName)).toBe(true);
    });

    it('should return bans ordered by name', async () => {
      const nameA = `${TEST_PREFIX}AAA_${TEST_TIMESTAMP}`;
      const nameZ = `${TEST_PREFIX}ZZZ_${TEST_TIMESTAMP}`;

      await createBan({ name: nameZ, type: 'character', bb_banned: true });
      await createBan({ name: nameA, type: 'character', bb_banned: true });

      const bans = await findAllBans('bb');

      const testBans = bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      const indexA = testBans.findIndex((b) => b.name === nameA);
      const indexZ = testBans.findIndex((b) => b.name === nameZ);

      expect(indexA).toBeLessThan(indexZ);
    });
  });

  describe('findBans', () => {
    it('should return paginated results', async () => {
      const name1 = `${TEST_PREFIX}Paginate_A_${TEST_TIMESTAMP}`;
      const name2 = `${TEST_PREFIX}Paginate_B_${TEST_TIMESTAMP}`;
      const name3 = `${TEST_PREFIX}Paginate_C_${TEST_TIMESTAMP}`;

      await createBan({ name: name1, type: 'character', bb_banned: true });
      await createBan({ name: name2, type: 'character', bb_banned: true });
      await createBan({ name: name3, type: 'character', bb_banned: true });

      const page1 = await findBans({ limit: 2, offset: 0, search: TEST_PREFIX });
      const page2 = await findBans({ limit: 2, offset: 2, search: TEST_PREFIX });

      expect(page1.bans.length).toBeLessThanOrEqual(2);
      expect(page1.total).toBeGreaterThanOrEqual(3);

      const allIds = [...page1.bans, ...page2.bans].map((b) => b.id);
      const uniqueIds = new Set(allIds);
      expect(uniqueIds.size).toBe(allIds.length);
    });

    it('should filter by type', async () => {
      const charName = uniqueBanName();
      const corpName = uniqueBanName();

      await createBan({ name: charName, type: 'character', bb_banned: true });
      await createBan({ name: corpName, type: 'corporation', bb_banned: true });

      const result = await findBans({
        limit: 100,
        offset: 0,
        type: 'character',
        search: TEST_PREFIX,
      });

      const testBans = result.bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      expect(testBans.every((b) => b.type === 'character')).toBe(true);
      expect(testBans.some((b) => b.name === charName)).toBe(true);
      expect(testBans.some((b) => b.name === corpName)).toBe(false);
    });

    it('should filter by banType bb', async () => {
      const bbName = uniqueBanName();
      const xupName = uniqueBanName();

      await createBan({ name: bbName, type: 'character', bb_banned: true });
      await createBan({ name: xupName, type: 'character', xup_banned: true, bb_banned: false });

      const result = await findBans({ limit: 100, offset: 0, banType: 'bb', search: TEST_PREFIX });

      const testBans = result.bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      expect(testBans.every((b) => b.bb_banned === true)).toBe(true);
      expect(testBans.some((b) => b.name === bbName)).toBe(true);
    });

    it('should filter by banType xup', async () => {
      const xupName = uniqueBanName();
      await createBan({ name: xupName, type: 'character', xup_banned: true });

      const result = await findBans({ limit: 100, offset: 0, banType: 'xup', search: TEST_PREFIX });

      const testBans = result.bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      expect(testBans.every((b) => b.xup_banned === true)).toBe(true);
    });

    it('should filter by banType hk', async () => {
      const hkName = uniqueBanName();
      await createBan({ name: hkName, type: 'character', hk_banned: true });

      const result = await findBans({ limit: 100, offset: 0, banType: 'hk', search: TEST_PREFIX });

      const testBans = result.bans.filter((b) => b.name.startsWith(TEST_PREFIX));
      expect(testBans.every((b) => b.hk_banned === true)).toBe(true);
    });

    it('should search by name (case-insensitive)', async () => {
      const searchTerm = `UniqueSearch_${TEST_TIMESTAMP}`;
      const matchingName = `${TEST_PREFIX}${searchTerm}`;
      const nonMatchingName = uniqueBanName();

      await createBan({ name: matchingName, type: 'character', bb_banned: true });
      await createBan({ name: nonMatchingName, type: 'character', bb_banned: true });

      const result = await findBans({ limit: 100, offset: 0, search: searchTerm.toLowerCase() });

      expect(result.bans.some((b) => b.name === matchingName)).toBe(true);
      expect(result.bans.some((b) => b.name === nonMatchingName)).toBe(false);
    });

    it('should search by reason', async () => {
      const searchTerm = `UniqueReason_${TEST_TIMESTAMP}`;
      const name = uniqueBanName();

      await createBan({ name, type: 'character', bb_banned: true, reason: searchTerm });

      const result = await findBans({ limit: 100, offset: 0, search: searchTerm });

      expect(result.bans.some((b) => b.name === name)).toBe(true);
    });

    it('should search by banned_by', async () => {
      const searchTerm = `UniqueBanner_${TEST_TIMESTAMP}`;
      const name = uniqueBanName();

      await createBan({ name, type: 'character', bb_banned: true, banned_by: searchTerm });

      const result = await findBans({ limit: 100, offset: 0, search: searchTerm });

      expect(result.bans.some((b) => b.name === name)).toBe(true);
    });

    it('should combine multiple filters', async () => {
      const matchName = `${TEST_PREFIX}CombinedFilter_${TEST_TIMESTAMP}`;
      const nonMatchName = uniqueBanName();

      await createBan({ name: matchName, type: 'character', bb_banned: true });
      await createBan({ name: nonMatchName, type: 'corporation', bb_banned: true });

      const result = await findBans({
        limit: 100,
        offset: 0,
        type: 'character',
        banType: 'bb',
        search: 'CombinedFilter',
      });

      expect(result.bans.some((b) => b.name === matchName)).toBe(true);
      expect(result.bans.some((b) => b.name === nonMatchName)).toBe(false);
    });

    it('should return empty results when no matches', async () => {
      const result = await findBans({
        limit: 100,
        offset: 0,
        search: 'NonExistentSearchTerm_xyz_99999',
      });

      expect(result.bans).toEqual([]);
      expect(result.total).toBe(0);
    });
  });

  describe('updateBan', () => {
    it('should update single field', async () => {
      const name = uniqueBanName();
      const ban = await createBan({ name, type: 'character', bb_banned: true });

      const updated = await updateBan(ban.id, { bb_banned: false });

      expect(updated).not.toBeNull();
      expect(updated?.bb_banned).toBe(false);
      expect(updated?.name).toBe(name);
    });

    it('should update multiple fields', async () => {
      const name = uniqueBanName();
      const ban = await createBan({ name, type: 'character', bb_banned: true });

      const newName = uniqueBanName();
      const updated = await updateBan(ban.id, {
        name: newName,
        type: 'corporation',
        bb_banned: false,
        xup_banned: true,
        hk_banned: true,
        reason: 'Updated reason',
        banned_by: 'NewAdmin',
      });

      expect(updated).not.toBeNull();
      expect(updated?.name).toBe(newName);
      expect(updated?.type).toBe('corporation');
      expect(updated?.bb_banned).toBe(false);
      expect(updated?.xup_banned).toBe(true);
      expect(updated?.hk_banned).toBe(true);
      expect(updated?.reason).toBe('Updated reason');
      expect(updated?.banned_by).toBe('NewAdmin');
    });

    it('should update esi_id', async () => {
      const name = uniqueBanName();
      const ban = await createBan({ name, type: 'character', bb_banned: true });

      const newEsiId = uniqueEsiId();
      const updated = await updateBan(ban.id, { esi_id: newEsiId });

      expect(updated?.esi_id).toBe(String(newEsiId));
    });

    it('should clear esi_id when set to null', async () => {
      const name = uniqueBanName();
      const esiId = uniqueEsiId();
      const ban = await createBan({ name, esi_id: esiId, type: 'character', bb_banned: true });

      const updated = await updateBan(ban.id, { esi_id: null });

      expect(updated?.esi_id).toBeNull();
    });

    it('should update ban_date', async () => {
      const name = uniqueBanName();
      const ban = await createBan({ name, type: 'character', bb_banned: true });

      const newDate = new Date('2024-06-15T12:00:00Z');
      const updated = await updateBan(ban.id, { ban_date: newDate });

      expect(updated?.ban_date).not.toBeNull();
      if (updated?.ban_date) {
        const updatedDateStr = updated.ban_date.toISOString().slice(0, 10);
        expect(updatedDateStr).toBe('2024-06-15');
      }
    });

    it('should set updated_at timestamp', async () => {
      const name = uniqueBanName();
      const ban = await createBan({ name, type: 'character', bb_banned: true });
      const originalUpdatedAt = ban.updated_at;

      await new Promise((resolve) => setTimeout(resolve, 10));

      const updated = await updateBan(ban.id, { reason: 'Trigger update' });

      expect(updated?.updated_at).not.toBeNull();
      if (originalUpdatedAt && updated?.updated_at) {
        expect(updated.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
      }
    });

    it('should return null for non-existent ban', async () => {
      const result = await updateBan(999999999, { bb_banned: true });

      expect(result).toBeNull();
    });
  });

  describe('deleteBan', () => {
    it('should delete existing ban and return it', async () => {
      const name = uniqueBanName();
      const ban = await createBan({ name, type: 'character', bb_banned: true });

      const deleted = await deleteBan(ban.id);

      expect(deleted).not.toBeNull();
      expect(deleted?.id).toBe(ban.id);
      expect(deleted?.name).toBe(name);

      const found = await findBanById(ban.id);
      expect(found).toBeNull();
    });

    it('should return null when deleting non-existent ban', async () => {
      const result = await deleteBan(999999999);

      expect(result).toBeNull();
    });
  });

  describe('upsertBan', () => {
    it('should create new ban when name does not exist', async () => {
      const name = uniqueBanName();

      const ban = await upsertBan({
        name,
        type: 'character',
        bb_banned: true,
        reason: 'Upsert create test',
      });

      expect(ban.id).toBeGreaterThan(0);
      expect(ban.name).toBe(name);
      expect(ban.bb_banned).toBe(true);
      expect(ban.reason).toBe('Upsert create test');
    });

    it('should update existing ban when name exists', async () => {
      const name = uniqueBanName();

      const created = await createBan({
        name,
        type: 'character',
        bb_banned: true,
        reason: 'Original reason',
      });

      const upserted = await upsertBan({
        name,
        type: 'corporation',
        bb_banned: false,
        xup_banned: true,
        reason: 'Updated reason',
      });

      expect(upserted.id).toBe(created.id);
      expect(upserted.name).toBe(name);
      expect(upserted.type).toBe('corporation');
      expect(upserted.bb_banned).toBe(false);
      expect(upserted.xup_banned).toBe(true);
      expect(upserted.reason).toBe('Updated reason');
    });

    it('should update esi_id on upsert', async () => {
      const name = uniqueBanName();
      const originalEsiId = uniqueEsiId();
      const newEsiId = uniqueEsiId();

      await createBan({ name, esi_id: originalEsiId, type: 'character', bb_banned: true });

      const upserted = await upsertBan({
        name,
        esi_id: newEsiId,
        type: 'character',
        bb_banned: true,
      });

      expect(upserted.esi_id).toBe(String(newEsiId));
    });

    it('should set updated_at on upsert', async () => {
      const name = uniqueBanName();
      const created = await createBan({ name, type: 'character', bb_banned: true });

      await new Promise((resolve) => setTimeout(resolve, 10));

      const upserted = await upsertBan({
        name,
        type: 'character',
        bb_banned: false,
      });

      if (created.updated_at && upserted.updated_at) {
        expect(upserted.updated_at.getTime()).toBeGreaterThan(created.updated_at.getTime());
      }
    });
  });

  describe('removeBanByName', () => {
    it('should delete entire ban when banType is "all"', async () => {
      const name = uniqueBanName();
      await createBan({ name, type: 'character', bb_banned: true, xup_banned: true });

      const result = await removeBanByName(name, 'all');

      expect(result).toBe(true);

      const found = await findBanByName(name, 'bb');
      expect(found).toBeNull();
    });

    it('should return false when removing non-existent ban with "all"', async () => {
      const result = await removeBanByName('NonExistentBan_xyz_999', 'all');

      expect(result).toBe(false);
    });

    it('should only remove specific ban type and keep others', async () => {
      const name = uniqueBanName();
      await createBan({ name, type: 'character', bb_banned: true, xup_banned: true });

      await removeBanByName(name, 'bb');

      const bbBan = await findBanByName(name, 'bb');
      const xupBan = await findBanByName(name, 'xup');

      expect(bbBan).toBeNull();
      expect(xupBan).not.toBeNull();
    });

    it('should delete record when all ban types are removed', async () => {
      const name = uniqueBanName();
      await createBan({ name, type: 'character', bb_banned: true });

      const result = await removeBanByName(name, 'bb');

      expect(result).toBe(true);

      const directFound = await findBanDirectly(
        (await queryRaw<{ id: number }>(`SELECT id FROM bb.ban_list WHERE name = $1`, [name]))
          .rows[0]?.id ?? 0
      );
      expect(directFound).toBeNull();
    });

    it('should handle case-insensitive name matching', async () => {
      const name = uniqueBanName();
      await createBan({ name, type: 'character', bb_banned: true });

      const result = await removeBanByName(name.toUpperCase(), 'all');

      expect(result).toBe(true);
    });
  });
});
