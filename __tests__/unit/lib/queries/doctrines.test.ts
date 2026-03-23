import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { queryRaw, query, closePool } from '@/lib/db';
import {
  findDoctrineById,
  findDoctrines,
  findDoctrineByName,
  createDoctrine,
  updateDoctrine,
  deleteDoctrine,
  getDoctrineShipName,
  findFleetTypeDoctrines,
  createFleetTypeDoctrine,
  deleteFleetTypeDoctrine,
  findPublicDoctrines,
  type CreateDoctrineData,
} from '@/lib/queries/doctrines';

const TEST_PREFIX = 'DoctrineTest_Doctrine_';
const TEST_FLEET_TYPE_PREFIX = 'DoctrineTest_Type_';
const TEST_SHIP_TYPE_ID = 999999;
const TEST_SHIP_NAME = 'Test Ship';
const TEST_CHARACTER_ID = 12345678;
const testTimestamp = Date.now();

interface TestDoctrine {
  id: number;
  name: string;
}

interface TestFleetType {
  id: number;
  name: string;
}

async function createTestDoctrine(
  suffix: string,
  overrides: Partial<CreateDoctrineData> = {}
): Promise<TestDoctrine> {
  const name = `${TEST_PREFIX}${testTimestamp}_${suffix}`;
  const doctrine = await createDoctrine({
    name,
    ship_type_id: TEST_SHIP_TYPE_ID,
    ship_name: TEST_SHIP_NAME,
    ship_group_id: 123,
    ship_group_name: 'Test Group',
    high_slots: 6,
    mid_slots: 5,
    low_slots: 4,
    rig_slots: 3,
    subsystem_slots: 0,
    high_slot_modules: [{ id: 1, name: 'Module 1' }],
    mid_slot_modules: [],
    low_slot_modules: [],
    rig_modules: [],
    subsystem_modules: [],
    drone_bay: [],
    cargo_items: [],
    notes: 'Test doctrine notes',
    display_order: 0,
    created_by: TEST_CHARACTER_ID,
    ...overrides,
  });
  return { id: doctrine.id, name: doctrine.name };
}

async function createTestFleetType(suffix: string): Promise<TestFleetType> {
  const name = `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_${suffix}`;
  const result = await query<{ id: number; name: string }>(
    `INSERT INTO bb.fleet_types (name, description, is_active, display_order, created_by)
     VALUES ($1, 'Test fleet type description', true, 0, $2)
     RETURNING id, name`,
    [name, TEST_CHARACTER_ID]
  );
  if (!result[0]) {
    throw new Error('Failed to create test fleet type');
  }
  return result[0];
}

async function cleanupTestDoctrines(): Promise<void> {
  await queryRaw(
    `DELETE FROM bb.fleet_type_doctrines WHERE doctrine_id IN (
    SELECT id FROM bb.doctrines WHERE name LIKE $1
  )`,
    [`${TEST_PREFIX}%`]
  );
  await queryRaw(`DELETE FROM bb.doctrines WHERE name LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function cleanupTestFleetTypes(): Promise<void> {
  await queryRaw(
    `DELETE FROM bb.fleet_type_doctrines WHERE fleet_type_id IN (
    SELECT id FROM bb.fleet_types WHERE name LIKE $1
  )`,
    [`${TEST_FLEET_TYPE_PREFIX}%`]
  );
  await queryRaw(`DELETE FROM bb.fleet_types WHERE name LIKE $1`, [`${TEST_FLEET_TYPE_PREFIX}%`]);
}

async function cleanupAll(): Promise<void> {
  await cleanupTestDoctrines();
  await cleanupTestFleetTypes();
}

describe('Doctrine Queries', () => {
  beforeAll(async () => {
    await cleanupAll();
  });

  afterAll(async () => {
    await cleanupAll();
    await closePool();
  });

  afterEach(async () => {
    await cleanupAll();
  });

  describe('createDoctrine', () => {
    it('should create a new doctrine with all fields', async () => {
      const doctrine = await createTestDoctrine('create_full');

      expect(doctrine.id).toBeGreaterThan(0);
      expect(doctrine.name).toContain(TEST_PREFIX);

      const fetched = await findDoctrineById(doctrine.id);
      expect(fetched).not.toBeNull();
      expect(fetched?.ship_type_id).toBe(TEST_SHIP_TYPE_ID.toString());
      expect(fetched?.ship_name).toBe(TEST_SHIP_NAME);
      expect(fetched?.high_slots).toBe(6);
      expect(fetched?.mid_slots).toBe(5);
      expect(fetched?.low_slots).toBe(4);
      expect(fetched?.rig_slots).toBe(3);
      expect(fetched?.is_active).toBe(true);
    });

    it('should create doctrine with minimal required fields', async () => {
      const name = `${TEST_PREFIX}${testTimestamp}_minimal`;
      const doctrine = await createDoctrine({
        name,
        ship_type_id: TEST_SHIP_TYPE_ID,
        ship_name: TEST_SHIP_NAME,
        created_by: TEST_CHARACTER_ID,
      });

      expect(doctrine.id).toBeGreaterThan(0);
      expect(doctrine.name).toBe(name);
      expect(doctrine.high_slots).toBe(0);
      expect(doctrine.mid_slots).toBe(0);
      expect(doctrine.is_active).toBe(true);
    });

    it('should store JSON modules correctly', async () => {
      const modules = [
        { id: 100, name: 'Cloak' },
        { id: 200, name: 'Torpedo Launcher' },
      ];
      const doctrine = await createTestDoctrine('json_modules', {
        high_slot_modules: modules,
      });

      const fetched = await findDoctrineById(doctrine.id);
      expect(fetched).not.toBeNull();
      expect(fetched?.high_slot_modules).toEqual(modules);
    });
  });

  describe('findDoctrineById', () => {
    it('should return doctrine when it exists', async () => {
      const created = await createTestDoctrine('find_by_id');
      const doctrine = await findDoctrineById(created.id);

      expect(doctrine).not.toBeNull();
      expect(doctrine?.id).toBe(created.id);
      expect(doctrine?.name).toBe(created.name);
    });

    it('should return null for non-existent id', async () => {
      const doctrine = await findDoctrineById(999999999);
      expect(doctrine).toBeNull();
    });
  });

  describe('findDoctrineByName', () => {
    it('should find doctrine by exact name match', async () => {
      const created = await createTestDoctrine('find_by_name');
      const doctrine = await findDoctrineByName(created.name);

      expect(doctrine).not.toBeNull();
      expect(doctrine?.id).toBe(created.id);
    });

    it('should return null for non-existent name', async () => {
      const doctrine = await findDoctrineByName('NonExistentDoctrineName_999999');
      expect(doctrine).toBeNull();
    });

    it('should be case-sensitive', async () => {
      const created = await createTestDoctrine('case_sensitive');
      const doctrine = await findDoctrineByName(created.name.toUpperCase());

      expect(doctrine).toBeNull();
    });
  });

  describe('findDoctrines', () => {
    it('should return all active doctrines by default', async () => {
      await createTestDoctrine('active_1');
      await createTestDoctrine('active_2');

      const doctrines = await findDoctrines({});
      const testDoctrines = doctrines.filter((d) => d.name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(2);
      expect(testDoctrines.every((d) => d.is_active === true)).toBe(true);
    });

    it('should include inactive doctrines when includeInactive is true', async () => {
      const active = await createTestDoctrine('include_active');
      const name = `${TEST_PREFIX}${testTimestamp}_include_inactive`;
      const inactiveDoctrine = await createDoctrine({
        name,
        ship_type_id: TEST_SHIP_TYPE_ID,
        ship_name: TEST_SHIP_NAME,
        created_by: TEST_CHARACTER_ID,
      });
      await updateDoctrine(inactiveDoctrine.id, {
        is_active: false,
        updated_by: TEST_CHARACTER_ID,
      });

      const withInactive = await findDoctrines({ includeInactive: true });
      const testDoctrines = withInactive.filter((d) => d.name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(2);
      expect(testDoctrines.some((d) => d.id === active.id)).toBe(true);
      expect(testDoctrines.some((d) => d.id === inactiveDoctrine.id)).toBe(true);
    });

    it('should filter by search term in name', async () => {
      await createTestDoctrine('searchable_alpha');
      await createTestDoctrine('searchable_beta');
      await createTestDoctrine('other_gamma');

      const searchResults = await findDoctrines({ search: 'searchable' });
      const testDoctrines = searchResults.filter((d) => d.name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(2);
      expect(testDoctrines.every((d) => d.name.includes('searchable'))).toBe(true);
    });

    it('should filter by search term in ship name (case insensitive)', async () => {
      const name = `${TEST_PREFIX}${testTimestamp}_custom_ship`;
      await createDoctrine({
        name,
        ship_type_id: TEST_SHIP_TYPE_ID,
        ship_name: 'UniqueShipType123',
        created_by: TEST_CHARACTER_ID,
      });

      const results = await findDoctrines({ search: 'uniqueshiptype' });
      const testDoctrines = results.filter((d) => d.name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(1);
      expect(testDoctrines[0]?.ship_name).toBe('UniqueShipType123');
    });

    it('should filter by ship type id', async () => {
      const customTypeId = 888888;
      await createTestDoctrine('ship_type_match', { ship_type_id: customTypeId });
      await createTestDoctrine('ship_type_no_match');

      const results = await findDoctrines({ shipTypeId: customTypeId });
      const testDoctrines = results.filter((d) => d.name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(1);
      expect(testDoctrines[0]?.ship_type_id).toBe(customTypeId.toString());
    });

    it('should combine multiple filters', async () => {
      const customTypeId = 777777;
      await createTestDoctrine('combo_match', { ship_type_id: customTypeId });
      await createTestDoctrine('combo_nomatch_type', { ship_type_id: 666666 });
      await createTestDoctrine('other_match', { ship_type_id: customTypeId });

      const results = await findDoctrines({
        search: 'combo',
        shipTypeId: customTypeId,
      });
      const testDoctrines = results.filter((d) => d.name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(1);
      expect(testDoctrines[0]?.name).toContain('combo_match');
    });

    it('should return empty array for no matches', async () => {
      await createTestDoctrine('no_match');

      const results = await findDoctrines({ search: 'xyz123456789' });
      const testDoctrines = results.filter((d) => d.name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(0);
    });
  });

  describe('updateDoctrine', () => {
    it('should update doctrine name', async () => {
      const created = await createTestDoctrine('update_name');
      const newName = `${TEST_PREFIX}${testTimestamp}_updated_name`;

      const updated = await updateDoctrine(created.id, {
        name: newName,
        updated_by: TEST_CHARACTER_ID,
      });

      expect(updated).not.toBeNull();
      expect(updated?.name).toBe(newName);
    });

    it('should update is_active status', async () => {
      const created = await createTestDoctrine('update_active');

      const deactivated = await updateDoctrine(created.id, {
        is_active: false,
        updated_by: TEST_CHARACTER_ID,
      });

      expect(deactivated).not.toBeNull();
      expect(deactivated?.is_active).toBe(false);

      const reactivated = await updateDoctrine(created.id, {
        is_active: true,
        updated_by: TEST_CHARACTER_ID,
      });

      expect(reactivated?.is_active).toBe(true);
    });

    it('should update JSON module arrays', async () => {
      const created = await createTestDoctrine('update_modules');
      const newModules = [
        { id: 500, name: 'New Module' },
        { id: 600, name: 'Another Module' },
      ];

      const updated = await updateDoctrine(created.id, {
        high_slot_modules: newModules,
        updated_by: TEST_CHARACTER_ID,
      });

      expect(updated?.high_slot_modules).toEqual(newModules);
    });

    it('should update multiple fields at once', async () => {
      const created = await createTestDoctrine('update_multiple');

      const updated = await updateDoctrine(created.id, {
        notes: 'Updated notes',
        display_order: 99,
        mid_slot_modules: [{ id: 1, name: 'Mid Module' }],
        updated_by: TEST_CHARACTER_ID,
      });

      expect(updated?.notes).toBe('Updated notes');
      expect(updated?.display_order).toBe(99);
      expect(updated?.mid_slot_modules).toEqual([{ id: 1, name: 'Mid Module' }]);
    });

    it('should return null for non-existent doctrine', async () => {
      const result = await updateDoctrine(999999999, {
        name: 'Should Not Exist',
        updated_by: TEST_CHARACTER_ID,
      });

      expect(result).toBeNull();
    });

    it('should update updated_at timestamp', async () => {
      const created = await createTestDoctrine('update_timestamp');

      await new Promise((resolve) => setTimeout(resolve, 100));

      const updated = await updateDoctrine(created.id, {
        notes: 'Trigger timestamp update',
        updated_by: TEST_CHARACTER_ID,
      });

      expect(updated).not.toBeNull();
      const fetched = await findDoctrineById(created.id);
      expect(fetched?.updated_at).not.toBeNull();
    });
  });

  describe('deleteDoctrine', () => {
    it('should delete existing doctrine', async () => {
      const created = await createTestDoctrine('to_delete');

      const deleted = await deleteDoctrine(created.id);

      expect(deleted).not.toBeNull();
      expect(deleted?.name).toBe(created.name);

      const fetched = await findDoctrineById(created.id);
      expect(fetched).toBeNull();
    });

    it('should return null for non-existent doctrine', async () => {
      const result = await deleteDoctrine(999999999);
      expect(result).toBeNull();
    });

    it('should cascade delete fleet type doctrine assignments', async () => {
      const doctrine = await createTestDoctrine('cascade_delete');
      const fleetType = await createTestFleetType('cascade_ft');

      await createFleetTypeDoctrine(fleetType.id, doctrine.id);

      const assignmentsBefore = await findFleetTypeDoctrines(fleetType.id);
      expect(assignmentsBefore.length).toBe(1);

      await deleteDoctrine(doctrine.id);

      const assignmentsAfter = await findFleetTypeDoctrines(fleetType.id);
      expect(assignmentsAfter.length).toBe(0);
    });
  });

  describe('getDoctrineShipName', () => {
    it('should return ship name for existing doctrine', async () => {
      const customShipName = 'Stealth Bomber Test';
      const name = `${TEST_PREFIX}${testTimestamp}_ship_name`;
      const doctrine = await createDoctrine({
        name,
        ship_type_id: TEST_SHIP_TYPE_ID,
        ship_name: customShipName,
        created_by: TEST_CHARACTER_ID,
      });

      const shipName = await getDoctrineShipName(doctrine.id);
      expect(shipName).toBe(customShipName);
    });

    it('should return null for non-existent doctrine', async () => {
      const shipName = await getDoctrineShipName(999999999);
      expect(shipName).toBeNull();
    });
  });

  describe('Fleet Type Doctrine Assignments', () => {
    describe('createFleetTypeDoctrine', () => {
      it('should create fleet type doctrine assignment', async () => {
        const doctrine = await createTestDoctrine('assign');
        const fleetType = await createTestFleetType('assign_ft');

        const assignment = await createFleetTypeDoctrine(fleetType.id, doctrine.id);

        expect(assignment.id).toBeGreaterThan(0);
        expect(assignment.fleet_type_id).toBe(fleetType.id);
        expect(assignment.doctrine_id).toBe(doctrine.id);
        expect(assignment.created_at).toBeDefined();
      });

      it('should throw on duplicate assignment', async () => {
        const doctrine = await createTestDoctrine('dup_assign');
        const fleetType = await createTestFleetType('dup_assign_ft');

        await createFleetTypeDoctrine(fleetType.id, doctrine.id);

        await expect(createFleetTypeDoctrine(fleetType.id, doctrine.id)).rejects.toThrow();
      });
    });

    describe('findFleetTypeDoctrines', () => {
      it('should return all doctrines assigned to fleet type', async () => {
        const doctrine1 = await createTestDoctrine('ftd_1');
        const doctrine2 = await createTestDoctrine('ftd_2');
        const fleetType = await createTestFleetType('ftd_ft');

        await createFleetTypeDoctrine(fleetType.id, doctrine1.id);
        await createFleetTypeDoctrine(fleetType.id, doctrine2.id);

        const doctrines = await findFleetTypeDoctrines(fleetType.id);

        expect(doctrines.length).toBe(2);
        expect(doctrines.some((d) => d.id === doctrine1.id)).toBe(true);
        expect(doctrines.some((d) => d.id === doctrine2.id)).toBe(true);
        expect(doctrines[0]?.assignment_id).toBeGreaterThan(0);
        expect(doctrines[0]?.assigned_at).toBeDefined();
      });

      it('should return empty array for fleet type with no doctrines', async () => {
        const fleetType = await createTestFleetType('empty_ft');

        const doctrines = await findFleetTypeDoctrines(fleetType.id);

        expect(doctrines).toEqual([]);
      });

      it('should include full doctrine details with assignment info', async () => {
        const doctrine = await createTestDoctrine('ftd_full', {
          notes: 'Full doctrine notes',
          high_slot_modules: [{ id: 1, name: 'Test' }],
        });
        const fleetType = await createTestFleetType('ftd_full_ft');

        await createFleetTypeDoctrine(fleetType.id, doctrine.id);

        const [fetched] = await findFleetTypeDoctrines(fleetType.id);

        expect(fetched?.name).toContain('ftd_full');
        expect(fetched?.notes).toBe('Full doctrine notes');
        expect(fetched?.high_slot_modules).toEqual([{ id: 1, name: 'Test' }]);
        expect(fetched?.assignment_id).toBeGreaterThan(0);
      });
    });

    describe('deleteFleetTypeDoctrine', () => {
      it('should delete existing assignment', async () => {
        const doctrine = await createTestDoctrine('delete_assign');
        const fleetType = await createTestFleetType('delete_assign_ft');

        await createFleetTypeDoctrine(fleetType.id, doctrine.id);

        const deletedCount = await deleteFleetTypeDoctrine(fleetType.id, doctrine.id);

        expect(deletedCount).toBe(1);

        const remaining = await findFleetTypeDoctrines(fleetType.id);
        expect(remaining.length).toBe(0);
      });

      it('should return 0 for non-existent assignment', async () => {
        const deletedCount = await deleteFleetTypeDoctrine(999999, 999999);
        expect(deletedCount).toBe(0);
      });

      it('should not affect other assignments', async () => {
        const doctrine1 = await createTestDoctrine('keep_1');
        const doctrine2 = await createTestDoctrine('delete_2');
        const fleetType = await createTestFleetType('partial_delete_ft');

        await createFleetTypeDoctrine(fleetType.id, doctrine1.id);
        await createFleetTypeDoctrine(fleetType.id, doctrine2.id);

        await deleteFleetTypeDoctrine(fleetType.id, doctrine2.id);

        const remaining = await findFleetTypeDoctrines(fleetType.id);
        expect(remaining.length).toBe(1);
        expect(remaining[0]?.id).toBe(doctrine1.id);
      });
    });
  });

  describe('findPublicDoctrines', () => {
    it('should return doctrines from active fleet types', async () => {
      const doctrine = await createTestDoctrine('public_1');
      const fleetType = await createTestFleetType('public_ft');

      await createFleetTypeDoctrine(fleetType.id, doctrine.id);

      const publicDoctrines = await findPublicDoctrines();
      const testDoctrines = publicDoctrines.filter((d) => d.doctrine_name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(1);
      expect(testDoctrines[0]?.fleet_type_id).toBe(fleetType.id);
      expect(testDoctrines[0]?.doctrine_id).toBe(doctrine.id);
    });

    it('should filter by fleet type id', async () => {
      const doctrine1 = await createTestDoctrine('filter_1');
      const doctrine2 = await createTestDoctrine('filter_2');
      const fleetType1 = await createTestFleetType('filter_ft1');
      const fleetType2 = await createTestFleetType('filter_ft2');

      await createFleetTypeDoctrine(fleetType1.id, doctrine1.id);
      await createFleetTypeDoctrine(fleetType2.id, doctrine2.id);

      const filtered = await findPublicDoctrines(fleetType1.id);
      const testDoctrines = filtered.filter((d) => d.doctrine_name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(1);
      expect(testDoctrines[0]?.fleet_type_id).toBe(fleetType1.id);
      expect(testDoctrines[0]?.doctrine_id).toBe(doctrine1.id);
    });

    it('should only include active doctrines', async () => {
      const activeDoctrine = await createTestDoctrine('active_public');
      const name = `${TEST_PREFIX}${testTimestamp}_inactive_public`;
      const inactiveDoctrine = await createDoctrine({
        name,
        ship_type_id: TEST_SHIP_TYPE_ID,
        ship_name: TEST_SHIP_NAME,
        created_by: TEST_CHARACTER_ID,
      });
      await updateDoctrine(inactiveDoctrine.id, {
        is_active: false,
        updated_by: TEST_CHARACTER_ID,
      });
      const fleetType = await createTestFleetType('active_check_ft');

      await createFleetTypeDoctrine(fleetType.id, activeDoctrine.id);
      await createFleetTypeDoctrine(fleetType.id, inactiveDoctrine.id);

      const publicDoctrines = await findPublicDoctrines();
      const testDoctrines = publicDoctrines.filter((d) => d.doctrine_name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(1);
      expect(testDoctrines[0]?.doctrine_id).toBe(activeDoctrine.id);
    });

    it('should only include doctrines from active fleet types', async () => {
      const doctrine = await createTestDoctrine('ft_active_check');

      const activeFTName = `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_active_pub`;
      const activeFT = (
        await query<{ id: number }>(
          `INSERT INTO bb.fleet_types (name, is_active, created_by)
         VALUES ($1, true, $2) RETURNING id`,
          [activeFTName, TEST_CHARACTER_ID]
        )
      )[0]!;

      const inactiveFTName = `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_inactive_pub`;
      const inactiveFT = (
        await query<{ id: number }>(
          `INSERT INTO bb.fleet_types (name, is_active, created_by)
         VALUES ($1, false, $2) RETURNING id`,
          [inactiveFTName, TEST_CHARACTER_ID]
        )
      )[0]!;

      await createFleetTypeDoctrine(activeFT.id, doctrine.id);

      const doctrine2 = await createTestDoctrine('ft_inactive_check');
      await queryRaw(
        `INSERT INTO bb.fleet_type_doctrines (fleet_type_id, doctrine_id) VALUES ($1, $2)`,
        [inactiveFT.id, doctrine2.id]
      );

      const publicDoctrines = await findPublicDoctrines();
      const testDoctrines = publicDoctrines.filter((d) => d.doctrine_name.startsWith(TEST_PREFIX));

      expect(testDoctrines.length).toBe(1);
      expect(testDoctrines[0]?.fleet_type_id).toBe(activeFT.id);
    });

    it('should return complete doctrine information', async () => {
      const doctrine = await createTestDoctrine('complete_public', {
        notes: 'Public doctrine notes',
        high_slot_modules: [{ id: 1, name: 'Module' }],
        display_order: 5,
      });
      const fleetType = await createTestFleetType('complete_ft');

      await createFleetTypeDoctrine(fleetType.id, doctrine.id);

      const [result] = (await findPublicDoctrines(fleetType.id)).filter((d) =>
        d.doctrine_name.startsWith(TEST_PREFIX)
      );

      expect(result?.fleet_type_name).toContain(TEST_FLEET_TYPE_PREFIX);
      expect(result?.doctrine_name).toContain(TEST_PREFIX);
      expect(result?.ship_type_id).toBe(TEST_SHIP_TYPE_ID.toString());
      expect(result?.ship_name).toBe(TEST_SHIP_NAME);
      expect(result?.notes).toBe('Public doctrine notes');
      expect(result?.high_slot_modules).toEqual([{ id: 1, name: 'Module' }]);
      expect(result?.doctrine_display_order).toBe(5);
    });

    it('should return empty array when no public doctrines exist', async () => {
      const fleetType = await createTestFleetType('empty_public_ft');

      const publicDoctrines = await findPublicDoctrines(fleetType.id);

      expect(publicDoctrines).toEqual([]);
    });
  });
});
