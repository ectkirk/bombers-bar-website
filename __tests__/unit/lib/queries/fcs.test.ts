import { describe, it, expect, afterEach, afterAll } from 'vitest';
import { queryRaw } from '@/lib/db';
import {
  findFCs,
  findFCById,
  findActiveFCById,
  createFC,
  updateFC,
  softDeleteFC,
} from '@/lib/queries/fcs';
import type { FCRow, CreateFCData } from '@/lib/queries/fcs';

const TEST_PREFIX = 'FCsQueryTest_';
const TEST_TIMESTAMP = Date.now();

function uniqueCharacterId(): number {
  return Math.floor(900000000 + Math.random() * 99999999);
}

function uniqueFCName(): string {
  return `${TEST_PREFIX}FC_${TEST_TIMESTAMP}_${Math.random().toString(36).slice(2, 8)}`;
}

async function deleteTestFCs(): Promise<void> {
  await queryRaw(`DELETE FROM bb.fleet_commanders WHERE main_character_name LIKE $1`, [
    `${TEST_PREFIX}%`,
  ]);
}

async function createTestFC(params: {
  mainCharacterId?: number;
  mainCharacterName?: string;
  status?: string;
  rank?: string;
  accessLevel?: string | null;
  bbCorpAltId?: number | null;
  bbCorpAltName?: string | null;
  notes?: string | null;
  additionalAlts?: unknown;
}): Promise<FCRow> {
  const data: CreateFCData = {
    main_character_id: params.mainCharacterId ?? uniqueCharacterId(),
    main_character_name: params.mainCharacterName ?? uniqueFCName(),
    status: params.status ?? 'Active',
    rank: params.rank ?? 'Junior FC',
    access_level: params.accessLevel ?? 'FC',
    bb_corp_alt_id: params.bbCorpAltId ?? null,
    bb_corp_alt_name: params.bbCorpAltName ?? null,
    additional_alts: params.additionalAlts ?? [],
    notes: params.notes ?? null,
  };
  return createFC(data);
}

describe('FCs Queries', () => {
  afterEach(async () => {
    await deleteTestFCs();
  });

  afterAll(async () => {
    await deleteTestFCs();
  });

  describe('findFCs', () => {
    it('should list all non-deleted FCs', async () => {
      const fc1Name = uniqueFCName();
      const fc2Name = uniqueFCName();

      await createTestFC({ mainCharacterName: fc1Name, status: 'Active' });
      await createTestFC({ mainCharacterName: fc2Name, status: 'Active' });
      await createTestFC({ status: 'Deleted' });

      const result = await findFCs({ limit: 500, offset: 0 });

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

      const result = await findFCs({ status: 'Active', limit: 500, offset: 0 });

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

      const result = await findFCs({ rank: 'Junior FC', limit: 500, offset: 0 });

      const testFcs = result.fcs.filter((fc) => fc.main_character_name.startsWith(TEST_PREFIX));
      expect(testFcs.every((fc) => fc.rank === 'Junior FC')).toBe(true);
    });

    it('should search by character name', async () => {
      const searchTerm = `SearchTerm_${TEST_TIMESTAMP}`;
      const matchingName = `${TEST_PREFIX}${searchTerm}`;
      const nonMatchingName = uniqueFCName();

      await createTestFC({ mainCharacterName: matchingName });
      await createTestFC({ mainCharacterName: nonMatchingName });

      const result = await findFCs({ search: searchTerm, limit: 500, offset: 0 });

      expect(result.fcs.some((fc) => fc.main_character_name === matchingName)).toBe(true);
      expect(result.fcs.some((fc) => fc.main_character_name === nonMatchingName)).toBe(false);
    });

    it('should search by BB corp alt name', async () => {
      const searchTerm = `AltSearch_${TEST_TIMESTAMP}`;
      const fcName = uniqueFCName();

      await createTestFC({
        mainCharacterName: fcName,
        bbCorpAltName: `${TEST_PREFIX}${searchTerm}`,
      });

      const result = await findFCs({ search: searchTerm, limit: 500, offset: 0 });

      expect(result.fcs.some((fc) => fc.main_character_name === fcName)).toBe(true);
    });

    it('should search by notes', async () => {
      const searchTerm = `NotesSearch_${TEST_TIMESTAMP}`;
      const fcName = uniqueFCName();

      await createTestFC({
        mainCharacterName: fcName,
        notes: `Some notes with ${searchTerm} in them`,
      });

      const result = await findFCs({ search: searchTerm, limit: 500, offset: 0 });

      expect(result.fcs.some((fc) => fc.main_character_name === fcName)).toBe(true);
    });

    it('should apply pagination with limit and offset', async () => {
      const fc1Name = `${TEST_PREFIX}Paginate_A_${TEST_TIMESTAMP}`;
      const fc2Name = `${TEST_PREFIX}Paginate_B_${TEST_TIMESTAMP}`;
      const fc3Name = `${TEST_PREFIX}Paginate_C_${TEST_TIMESTAMP}`;

      await createTestFC({ mainCharacterName: fc1Name });
      await createTestFC({ mainCharacterName: fc2Name });
      await createTestFC({ mainCharacterName: fc3Name });

      const page1 = await findFCs({ limit: 2, offset: 0 });
      const page2 = await findFCs({ limit: 2, offset: 2 });

      expect(page1.fcs.length).toBeLessThanOrEqual(2);
      expect(page1.total).toBeGreaterThanOrEqual(3);

      const allIds = [...page1.fcs, ...page2.fcs].map((fc) => fc.id);
      const uniqueIds = new Set(allIds);
      expect(uniqueIds.size).toBe(allIds.length);
    });

    it('should return correct total count', async () => {
      await createTestFC({ status: 'Active' });
      await createTestFC({ status: 'Active' });

      const result = await findFCs({ limit: 1, offset: 0 });

      expect(result.total).toBeGreaterThanOrEqual(2);
      expect(result.fcs.length).toBe(1);
    });

    it('should return empty results when no matches', async () => {
      const result = await findFCs({
        search: 'NonExistentSearchTerm_xyz_9999',
        limit: 500,
        offset: 0,
      });

      expect(result.fcs).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should combine multiple filters', async () => {
      const searchTerm = `Combined_${TEST_TIMESTAMP}`;
      const matchingName = `${TEST_PREFIX}${searchTerm}`;

      await createTestFC({ mainCharacterName: matchingName, status: 'Active', rank: 'Senior FC' });
      await createTestFC({
        mainCharacterName: uniqueFCName(),
        status: 'Active',
        rank: 'Junior FC',
      });
      await createTestFC({
        mainCharacterName: `${TEST_PREFIX}${searchTerm}_inactive`,
        status: 'Inactive',
        rank: 'Senior FC',
      });

      const result = await findFCs({
        status: 'Active',
        rank: 'Senior FC',
        search: searchTerm,
        limit: 500,
        offset: 0,
      });

      expect(result.fcs.length).toBe(1);
      expect(result.fcs[0].main_character_name).toBe(matchingName);
    });

    it('should handle null filter values', async () => {
      await createTestFC({ status: 'Active' });

      const result = await findFCs({
        status: null,
        rank: null,
        search: null,
        limit: 500,
        offset: 0,
      });

      expect(result.total).toBeGreaterThanOrEqual(1);
    });

    it('should return main_character_id as string type', async () => {
      const characterId = uniqueCharacterId();
      await createTestFC({ mainCharacterId: characterId });

      const result = await findFCs({ limit: 500, offset: 0 });
      const testFc = result.fcs.find((fc) => fc.main_character_name.startsWith(TEST_PREFIX));

      expect(testFc).not.toBeUndefined();
      expect(typeof testFc?.main_character_id).toBe('string');
    });
  });

  describe('findFCById', () => {
    it('should find FC by ID', async () => {
      const fcName = uniqueFCName();
      const created = await createTestFC({ mainCharacterName: fcName });

      const fc = await findFCById(created.id);

      expect(fc).not.toBeNull();
      expect(fc?.id).toBe(created.id);
      expect(fc?.main_character_name).toBe(fcName);
    });

    it('should find even deleted FC by ID', async () => {
      const created = await createTestFC({ status: 'Deleted' });

      const fc = await findFCById(created.id);

      expect(fc).not.toBeNull();
      expect(fc?.status).toBe('Deleted');
    });

    it('should return null when ID not found', async () => {
      const fc = await findFCById(999999999);

      expect(fc).toBeNull();
    });

    it('should return main_character_id as string', async () => {
      const characterId = uniqueCharacterId();
      const created = await createTestFC({ mainCharacterId: characterId });

      const fc = await findFCById(created.id);

      expect(fc).not.toBeNull();
      expect(typeof fc?.main_character_id).toBe('string');
      expect(fc?.main_character_id).toBe(characterId.toString());
    });
  });

  describe('findActiveFCById', () => {
    it('should find active FC by ID', async () => {
      const fcName = uniqueFCName();
      const created = await createTestFC({ mainCharacterName: fcName, status: 'Active' });

      const fc = await findActiveFCById(created.id);

      expect(fc).not.toBeNull();
      expect(fc?.id).toBe(created.id);
      expect(fc?.main_character_name).toBe(fcName);
      expect(fc?.status).toBe('Active');
    });

    it('should find inactive FC by ID (not deleted)', async () => {
      const fcName = uniqueFCName();
      const created = await createTestFC({ mainCharacterName: fcName, status: 'Inactive' });

      const fc = await findActiveFCById(created.id);

      expect(fc).not.toBeNull();
      expect(fc?.status).toBe('Inactive');
    });

    it('should return null for deleted FC', async () => {
      const created = await createTestFC({ status: 'Deleted' });

      const fc = await findActiveFCById(created.id);

      expect(fc).toBeNull();
    });

    it('should return null when ID not found', async () => {
      const fc = await findActiveFCById(999999999);

      expect(fc).toBeNull();
    });

    it('should differ from findFCById for deleted FCs', async () => {
      const created = await createTestFC({ status: 'Deleted' });

      const findByIdResult = await findFCById(created.id);
      const findActiveResult = await findActiveFCById(created.id);

      expect(findByIdResult).not.toBeNull();
      expect(findActiveResult).toBeNull();
    });
  });

  describe('createFC', () => {
    it('should create new FC with all fields', async () => {
      const characterId = uniqueCharacterId();
      const fcName = uniqueFCName();
      const altId = uniqueCharacterId();

      const fc = await createFC({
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
      expect(fc.main_character_id).toBe(characterId.toString());
      expect(fc.status).toBe('Active');
      expect(fc.rank).toBe('Senior FC');
      expect(fc.access_level).toBe('Council');
      expect(fc.bb_corp_alt_id).toBe(altId.toString());
      expect(fc.notes).toBe('Test notes');
    });

    it('should create FC with minimal required fields', async () => {
      const characterId = uniqueCharacterId();
      const fcName = uniqueFCName();

      const fc = await createFC({
        main_character_id: characterId,
        main_character_name: fcName,
        status: 'Active',
        rank: 'Junior FC',
      });

      expect(fc.id).toBeGreaterThan(0);
      expect(fc.main_character_name).toBe(fcName);
      expect(fc.bb_corp_alt_id).toBeNull();
      expect(fc.bb_corp_alt_name).toBeNull();
      expect(fc.access_level).toBeNull();
      expect(fc.notes).toBeNull();
    });

    it('should store additional_alts as JSON', async () => {
      const additionalAlts = [
        { id: 111, name: 'Alt One' },
        { id: 222, name: 'Alt Two' },
      ];

      const fc = await createFC({
        main_character_id: uniqueCharacterId(),
        main_character_name: uniqueFCName(),
        status: 'Active',
        rank: 'Junior FC',
        additional_alts: additionalAlts,
      });

      expect(fc.additional_alts).toEqual(additionalAlts);
    });

    it('should set created_at and updated_at timestamps', async () => {
      const fc = await createFC({
        main_character_id: uniqueCharacterId(),
        main_character_name: uniqueFCName(),
        status: 'Active',
        rank: 'Junior FC',
      });

      expect(fc.created_at).not.toBeNull();
      expect(fc.updated_at).not.toBeNull();
    });
  });

  describe('updateFC', () => {
    it('should update single field', async () => {
      const fc = await createTestFC({});

      const updated = await updateFC(fc.id, { status: 'Inactive' });

      expect(updated).not.toBeNull();
      expect(updated?.status).toBe('Inactive');
      expect(updated?.rank).toBe(fc.rank);
    });

    it('should update multiple fields', async () => {
      const fc = await createTestFC({});
      const newName = uniqueFCName();

      const updated = await updateFC(fc.id, {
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

      const updated = await updateFC(fc.id, {
        bb_corp_alt_id: newAltId,
        bb_corp_alt_name: newAltName,
      });

      expect(updated).not.toBeNull();
      expect(updated?.bb_corp_alt_id).toBe(newAltId.toString());
      expect(updated?.bb_corp_alt_name).toBe(newAltName);
    });

    it('should update main_character_id', async () => {
      const fc = await createTestFC({});
      const newCharacterId = uniqueCharacterId();

      const updated = await updateFC(fc.id, { main_character_id: newCharacterId });

      expect(updated).not.toBeNull();
      expect(updated?.main_character_id).toBe(newCharacterId.toString());
    });

    it('should update additional_alts', async () => {
      const fc = await createTestFC({});
      const newAlts = [
        { id: 333, name: 'Alt3' },
        { id: 444, name: 'Alt4' },
      ];

      const updated = await updateFC(fc.id, { additional_alts: newAlts });

      expect(updated).not.toBeNull();
      expect(updated?.additional_alts).toEqual(newAlts);
    });

    it('should set updated_at timestamp', async () => {
      const fc = await createTestFC({});
      const originalUpdatedAt = fc.updated_at;

      await new Promise((resolve) => setTimeout(resolve, 10));

      const updated = await updateFC(fc.id, { notes: 'Trigger update' });

      expect(updated?.updated_at).not.toBeNull();
      if (originalUpdatedAt && updated?.updated_at) {
        expect(updated.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
      }
    });

    it('should return null for non-existent FC', async () => {
      const result = await updateFC(999999999, { status: 'Active' });

      expect(result).toBeNull();
    });

    it('should clear nullable fields when set to null', async () => {
      const fc = await createTestFC({
        bbCorpAltId: uniqueCharacterId(),
        bbCorpAltName: `${TEST_PREFIX}ToClear`,
        accessLevel: 'FC',
        notes: 'Some notes',
      });

      const updated = await updateFC(fc.id, {
        bb_corp_alt_id: null,
        bb_corp_alt_name: null,
        access_level: null,
        notes: null,
      });

      expect(updated?.bb_corp_alt_id).toBeNull();
      expect(updated?.bb_corp_alt_name).toBeNull();
      expect(updated?.access_level).toBeNull();
      expect(updated?.notes).toBeNull();
    });

    it('should not modify unspecified fields', async () => {
      const originalName = uniqueFCName();
      const fc = await createTestFC({
        mainCharacterName: originalName,
        rank: 'Junior FC',
        accessLevel: 'FC',
      });

      const updated = await updateFC(fc.id, { notes: 'Only notes changed' });

      expect(updated?.main_character_name).toBe(originalName);
      expect(updated?.rank).toBe('Junior FC');
      expect(updated?.access_level).toBe('FC');
    });
  });

  describe('softDeleteFC', () => {
    it('should set status to Deleted', async () => {
      const fc = await createTestFC({ status: 'Active' });

      const deleted = await softDeleteFC(fc.id);

      expect(deleted).not.toBeNull();
      expect(deleted?.status).toBe('Deleted');
    });

    it('should update the updated_at timestamp', async () => {
      const fc = await createTestFC({});
      const originalUpdatedAt = fc.updated_at;

      await new Promise((resolve) => setTimeout(resolve, 10));

      const deleted = await softDeleteFC(fc.id);

      if (originalUpdatedAt && deleted?.updated_at) {
        expect(deleted.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
      }
    });

    it('should return null for non-existent FC', async () => {
      const result = await softDeleteFC(999999999);

      expect(result).toBeNull();
    });

    it('should make FC no longer appear in findActiveFCById', async () => {
      const fc = await createTestFC({ status: 'Active' });

      await softDeleteFC(fc.id);

      const found = await findActiveFCById(fc.id);
      expect(found).toBeNull();
    });

    it('should still allow findFCById to find deleted FC', async () => {
      const fc = await createTestFC({ status: 'Active' });

      await softDeleteFC(fc.id);

      const found = await findFCById(fc.id);
      expect(found).not.toBeNull();
      expect(found?.status).toBe('Deleted');
    });

    it('should exclude deleted FC from findFCs', async () => {
      const fcName = uniqueFCName();
      const fc = await createTestFC({ mainCharacterName: fcName, status: 'Active' });

      await softDeleteFC(fc.id);

      const result = await findFCs({ limit: 500, offset: 0 });
      expect(result.fcs.some((f) => f.id === fc.id)).toBe(false);
    });

    it('should preserve other fields when soft deleting', async () => {
      const fcName = uniqueFCName();
      const notes = 'Important notes to preserve';
      const fc = await createTestFC({
        mainCharacterName: fcName,
        notes,
        rank: 'Senior FC',
        accessLevel: 'Council',
      });

      const deleted = await softDeleteFC(fc.id);

      expect(deleted?.main_character_name).toBe(fcName);
      expect(deleted?.notes).toBe(notes);
      expect(deleted?.rank).toBe('Senior FC');
      expect(deleted?.access_level).toBe('Council');
    });

    it('should work on already inactive FC', async () => {
      const fc = await createTestFC({ status: 'Inactive' });

      const deleted = await softDeleteFC(fc.id);

      expect(deleted).not.toBeNull();
      expect(deleted?.status).toBe('Deleted');
    });
  });
});
