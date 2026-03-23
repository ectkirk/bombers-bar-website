import { describe, it, expect, afterEach } from 'vitest';
import { deleteTestBans, findBanByName } from '@/__tests__/setup/db';
import { isBanned, areBanned, getAllBans, addBan, removeBan } from '@/lib/banlist/checker';

describe('Ban List Checker', () => {
  const testBanName = 'TestBannedEntity_' + Date.now();

  afterEach(async () => {
    await deleteTestBans('TestBannedEntity_');
  });

  describe('addBan', () => {
    it('should create a new ban', async () => {
      const ban = await addBan({
        name: testBanName,
        type: 'character',
        bbBanned: true,
        reason: 'Test ban',
      });

      expect(ban.name).toBe(testBanName);
      expect(ban.bb_banned).toBe(true);
      expect(ban.xup_banned).toBe(false);
      expect(ban.type).toBe('character');
    });

    it('should update an existing ban (upsert)', async () => {
      await addBan({
        name: testBanName,
        type: 'character',
        bbBanned: true,
      });

      const updated = await addBan({
        name: testBanName,
        type: 'character',
        bbBanned: false,
        xupBanned: true,
      });

      expect(updated.bb_banned).toBe(false);
      expect(updated.xup_banned).toBe(true);
    });
  });

  describe('isBanned', () => {
    it('should return ban record when entity is banned by name', async () => {
      await addBan({
        name: testBanName,
        type: 'character',
        bbBanned: true,
      });

      const result = await isBanned(testBanName, 'bb');
      expect(result).not.toBeNull();
      expect(result?.name).toBe(testBanName);
    });

    it('should return null when entity is not banned', async () => {
      const result = await isBanned('NonExistentEntity', 'bb');
      expect(result).toBeNull();
    });

    it('should return null when entity is banned but for different type', async () => {
      await addBan({
        name: testBanName,
        type: 'character',
        bbBanned: true,
        xupBanned: false,
      });

      const result = await isBanned(testBanName, 'xup');
      expect(result).toBeNull();
    });

    it('should find ban by ESI ID', async () => {
      const testEsiId = 999999999;
      await addBan({
        name: testBanName,
        esiId: testEsiId,
        type: 'character',
        bbBanned: true,
      });

      const result = await isBanned(testEsiId, 'bb');
      expect(result).not.toBeNull();
      expect(result?.esi_id).toBe(testEsiId);
    });
  });

  describe('areBanned', () => {
    it('should return map of banned entities', async () => {
      const name1 = testBanName + '_1';
      const name2 = testBanName + '_2';

      await addBan({ name: name1, type: 'character', bbBanned: true });
      await addBan({ name: name2, type: 'corporation', bbBanned: true });

      const result = await areBanned([name1, name2, 'NotBanned'], 'bb');

      expect(result.size).toBeGreaterThanOrEqual(2);
      expect(result.has(name1.toLowerCase())).toBe(true);
      expect(result.has(name2.toLowerCase())).toBe(true);
      expect(result.has('notbanned')).toBe(false);
    });
  });

  describe('getAllBans', () => {
    it('should return all bans for specific type', async () => {
      await addBan({ name: testBanName, type: 'character', bbBanned: true });

      const bans = await getAllBans('bb');
      const testBan = bans.find((b) => b.name === testBanName);

      expect(testBan).toBeDefined();
      expect(testBan?.bb_banned).toBe(true);
    });

    it('should return all bans when type is "all"', async () => {
      const name1 = testBanName + '_bb';
      const name2 = testBanName + '_xup';

      await addBan({ name: name1, type: 'character', bbBanned: true });
      await addBan({ name: name2, type: 'character', xupBanned: true });

      const bans = await getAllBans('all');
      const bbBan = bans.find((b) => b.name === name1);
      const xupBan = bans.find((b) => b.name === name2);

      expect(bbBan).toBeDefined();
      expect(xupBan).toBeDefined();
    });
  });

  describe('removeBan', () => {
    it('should remove entire ban when banType is "all"', async () => {
      await addBan({ name: testBanName, type: 'character', bbBanned: true });

      const result = await removeBan(testBanName, 'all');
      expect(result).toBe(true);

      const check = await isBanned(testBanName, 'bb');
      expect(check).toBeNull();
    });

    it('should only remove specific ban type', async () => {
      await addBan({
        name: testBanName,
        type: 'character',
        bbBanned: true,
        xupBanned: true,
      });

      await removeBan(testBanName, 'bb');

      const bbCheck = await isBanned(testBanName, 'bb');
      const xupCheck = await isBanned(testBanName, 'xup');

      expect(bbCheck).toBeNull();
      expect(xupCheck).not.toBeNull();
    });

    it('should delete record when all ban types are removed', async () => {
      await addBan({ name: testBanName, type: 'character', bbBanned: true });

      await removeBan(testBanName, 'bb');

      const ban = await findBanByName(testBanName);
      expect(ban).toBeNull();
    });
  });
});
