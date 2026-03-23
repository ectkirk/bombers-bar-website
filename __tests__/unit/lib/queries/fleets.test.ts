import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { queryRaw, query, closePool } from '@/lib/db';
import {
  findFleetsForImminentAlert,
  updateFleetImminentNotified,
  findFleetsToStart,
  updateFleetStarted,
  findInProgressFleets,
  updateFleetsCompleted,
  findUpcomingScheduledFleets,
  findFleetsInTimeRange,
  findFirstFleetInTimeRange,
  findUpcomingPublicFleets,
  findFleetsWithFilters,
  findFleetById,
  findFleetByIdBasic,
  createFleet,
  updateFleet,
  cancelFleet,
  findFleetTypes,
  findFleetTypesWithCounts,
  findFleetTypeById,
  findFleetTypeByName,
  createFleetType,
  updateFleetType,
  deleteFleetType,
  findFleetTypeWithDoctrineCount,
  findFleetParticipants,
  findFleetParticipantById,
  findFleetParticipantWithFleet,
  findFleetParticipantByCharacter,
  findFleetHunterById,
  createFleetParticipant,
  deleteFleetParticipant,
  findFleetKills,
  getFleetKillStats,
  findFleetKillByKillmailId,
  createFleetKill,
  findAllFleetCommanders,
  findActiveFleetCommanderById,
  findFleetTypeDoctrines,
  createFleetTypeDoctrineAssignment,
  deleteFleetTypeDoctrineAssignment,
  findFleetForSignup,
  findCalendarFleets,
  findPublicFleets,
  type CreateFleetData,
  type CreateFleetTypeData,
  type CreateFleetParticipantData,
  type CreateFleetKillData,
} from '@/lib/queries/fleets';

const TEST_PREFIX = 'FleetTest_Fleet_';
const TEST_FLEET_TYPE_PREFIX = 'FleetTest_Type_';
const TEST_FC_PREFIX = 'FleetTest_FC_';
const TEST_DOCTRINE_PREFIX = 'FleetTest_Doctrine_';
const TEST_CHARACTER_ID = '12345678';
const testTimestamp = Date.now();

interface TestFleetType {
  id: number;
  name: string;
}

interface TestFleetCommander {
  id: number;
  characterId: string;
  name: string;
}

interface TestFleet {
  id: number;
  fleetTypeId: number;
  fcId: number;
}

interface TestParticipant {
  id: number;
  fleetId: number;
  characterId: string;
}

interface TestDoctrine {
  id: number;
  name: string;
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

let fcCounter = 0;

async function createTestFleetCommander(suffix: string): Promise<TestFleetCommander> {
  fcCounter++;
  const characterId = `${testTimestamp}${fcCounter}`.slice(-10);
  const name = `${TEST_FC_PREFIX}${testTimestamp}_${suffix}`;
  const result = await query<{ id: number; main_character_id: string; main_character_name: string }>(
    `INSERT INTO bb.fleet_commanders (main_character_id, main_character_name, rank, access_level, status)
     VALUES ($1, $2, 'Junior FC', 'FC', 'Active')
     RETURNING id, main_character_id, main_character_name`,
    [characterId, name]
  );
  if (!result[0]) {
    throw new Error('Failed to create test fleet commander');
  }
  return {
    id: result[0].id,
    characterId: result[0].main_character_id,
    name: result[0].main_character_name,
  };
}

interface CreateTestFleetOptions {
  skipNotificationFlags?: boolean;
}

async function createTestFleet(
  fleetType: TestFleetType,
  fc: TestFleetCommander,
  suffix: string,
  overrides: Partial<CreateFleetData> = {},
  options: CreateTestFleetOptions = {}
): Promise<TestFleet> {
  // Use year 2099 by default and status='cancelled' to prevent:
  // 1. Triggering Discord notifications
  // 2. Appearing on the public fleet page
  const scheduledAt = overrides.scheduled_at || new Date('2099-01-01T12:00:00Z');
  const data: CreateFleetData = {
    scheduled_at: scheduledAt,
    timezone: 'UTC',
    duration_minutes: 120,
    fleet_type_id: fleetType.id,
    fc_id: fc.id,
    title: `${TEST_PREFIX}${testTimestamp}_${suffix}`,
    description: 'Test fleet description',
    staging_system: 'Jita',
    comms_channel: 'Test Channel',
    created_by: TEST_CHARACTER_ID,
    ...overrides,
  };

  const fleet = await createFleet(data);

  // Set status to 'cancelled' by default so fleets don't appear on public page
  // Also mark as already notified to prevent Discord notifications
  // Tests that need specific status should set it via overrides.status
  if (!options.skipNotificationFlags) {
    const targetStatus = overrides.status || 'cancelled';
    await queryRaw(
      `UPDATE bb.fleets
       SET status = $2,
           imminent_notified_at = NOW(),
           started_notified_at = NOW()
       WHERE id = $1`,
      [fleet.id, targetStatus]
    );
  }

  return {
    id: fleet.id,
    fleetTypeId: fleetType.id,
    fcId: fc.id,
  };
}

let participantCounter = 0;
let killmailCounter = 0;

function generateKillmailId(): string {
  killmailCounter++;
  return `${testTimestamp}${killmailCounter}`;
}

async function createTestParticipant(
  fleetId: number,
  suffix: string
): Promise<TestParticipant> {
  participantCounter++;
  const characterId = `${testTimestamp}${participantCounter}`.slice(-10);
  const data: CreateFleetParticipantData = {
    fleet_id: fleetId,
    character_id: characterId,
    character_name: `TestPilot_${suffix}`,
    role: 'Hunter',
    added_by: TEST_CHARACTER_ID,
  };

  const participant = await createFleetParticipant(data);
  return {
    id: participant.id,
    fleetId: participant.fleet_id,
    characterId: participant.character_id,
  };
}

async function createTestDoctrine(suffix: string): Promise<TestDoctrine> {
  const name = `${TEST_DOCTRINE_PREFIX}${testTimestamp}_${suffix}`;
  const result = await query<{ id: number; name: string }>(
    `INSERT INTO bb.doctrines (name, ship_type_id, ship_name, is_active, created_by)
     VALUES ($1, 123456, 'Test Ship', true, $2)
     RETURNING id, name`,
    [name, TEST_CHARACTER_ID]
  );
  if (!result[0]) {
    throw new Error('Failed to create test doctrine');
  }
  return result[0];
}

async function cleanupAll(): Promise<void> {
  await queryRaw(`DELETE FROM bb.fleet_kills WHERE fleet_id IN (
    SELECT id FROM bb.fleets WHERE title LIKE $1 OR fleet_type_id IN (
      SELECT id FROM bb.fleet_types WHERE name LIKE $2
    )
  )`, [`${TEST_PREFIX}%`, `${TEST_FLEET_TYPE_PREFIX}%`]);

  await queryRaw(`DELETE FROM bb.fleet_participants WHERE fleet_id IN (
    SELECT id FROM bb.fleets WHERE title LIKE $1 OR fleet_type_id IN (
      SELECT id FROM bb.fleet_types WHERE name LIKE $2
    )
  )`, [`${TEST_PREFIX}%`, `${TEST_FLEET_TYPE_PREFIX}%`]);

  await queryRaw(`DELETE FROM bb.fleets WHERE title LIKE $1 OR fleet_type_id IN (
    SELECT id FROM bb.fleet_types WHERE name LIKE $2
  )`, [`${TEST_PREFIX}%`, `${TEST_FLEET_TYPE_PREFIX}%`]);

  await queryRaw(`DELETE FROM bb.fleet_type_doctrines WHERE fleet_type_id IN (
    SELECT id FROM bb.fleet_types WHERE name LIKE $1
  ) OR doctrine_id IN (
    SELECT id FROM bb.doctrines WHERE name LIKE $2
  )`, [`${TEST_FLEET_TYPE_PREFIX}%`, `${TEST_DOCTRINE_PREFIX}%`]);

  await queryRaw(`DELETE FROM bb.doctrines WHERE name LIKE $1`, [`${TEST_DOCTRINE_PREFIX}%`]);

  await queryRaw(`DELETE FROM bb.fleet_types WHERE name LIKE $1`, [`${TEST_FLEET_TYPE_PREFIX}%`]);

  await queryRaw(`DELETE FROM bb.fleet_commanders WHERE main_character_name LIKE $1`, [`${TEST_FC_PREFIX}%`]);
}

describe('Fleet Queries', () => {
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

  describe('Fleet Type Queries', () => {
    describe('createFleetType', () => {
      it('should create a new fleet type with all fields', async () => {
        const data: CreateFleetTypeData = {
          name: `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_create`,
          description: 'Test description',
          display_order: 5,
          created_by: TEST_CHARACTER_ID,
        };

        const fleetType = await createFleetType(data);

        expect(fleetType.id).toBeGreaterThan(0);
        expect(fleetType.name).toBe(data.name);
        expect(fleetType.description).toBe('Test description');
        expect(fleetType.display_order).toBe(5);
        expect(fleetType.is_active).toBe(true);
      });

      it('should create fleet type with null description', async () => {
        const data: CreateFleetTypeData = {
          name: `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_null_desc`,
          description: null,
          display_order: 0,
          created_by: TEST_CHARACTER_ID,
        };

        const fleetType = await createFleetType(data);

        expect(fleetType.id).toBeGreaterThan(0);
        expect(fleetType.description).toBeNull();
      });
    });

    describe('findFleetTypeById', () => {
      it('should return fleet type when it exists', async () => {
        const created = await createTestFleetType('find_by_id');

        const fleetType = await findFleetTypeById(created.id);

        expect(fleetType).not.toBeNull();
        expect(fleetType?.id).toBe(created.id);
        expect(fleetType?.name).toBe(created.name);
      });

      it('should return null for non-existent id', async () => {
        const fleetType = await findFleetTypeById(999999999);
        expect(fleetType).toBeNull();
      });
    });

    describe('findFleetTypeByName', () => {
      it('should find fleet type by exact name match', async () => {
        const created = await createTestFleetType('find_by_name');

        const fleetType = await findFleetTypeByName(created.name);

        expect(fleetType).not.toBeNull();
        expect(fleetType?.id).toBe(created.id);
      });

      it('should return null for non-existent name', async () => {
        const fleetType = await findFleetTypeByName('NonExistentFleetType_999999');
        expect(fleetType).toBeNull();
      });
    });

    describe('findFleetTypes', () => {
      it('should return only active fleet types by default', async () => {
        await createTestFleetType('active_1');
        const inactive = await createTestFleetType('inactive_1');
        await queryRaw(`UPDATE bb.fleet_types SET is_active = false WHERE id = $1`, [inactive.id]);

        const fleetTypes = await findFleetTypes(false);
        const testTypes = fleetTypes.filter((ft) => ft.name.startsWith(TEST_FLEET_TYPE_PREFIX));

        expect(testTypes.length).toBe(1);
        expect(testTypes[0]?.name).toContain('active_1');
      });

      it('should include inactive fleet types when requested', async () => {
        await createTestFleetType('active_2');
        const inactive = await createTestFleetType('inactive_2');
        await queryRaw(`UPDATE bb.fleet_types SET is_active = false WHERE id = $1`, [inactive.id]);

        const fleetTypes = await findFleetTypes(true);
        const testTypes = fleetTypes.filter((ft) => ft.name.startsWith(TEST_FLEET_TYPE_PREFIX));

        expect(testTypes.length).toBe(2);
      });

      it('should order by display_order and name', async () => {
        await query(
          `INSERT INTO bb.fleet_types (name, display_order, is_active, created_by)
           VALUES ($1, 10, true, $2), ($3, 5, true, $2), ($4, 5, true, $2)`,
          [
            `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_order_z`,
            TEST_CHARACTER_ID,
            `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_order_b`,
            `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_order_a`,
          ]
        );

        const fleetTypes = await findFleetTypes(false);
        const testTypes = fleetTypes.filter((ft) => ft.name.startsWith(TEST_FLEET_TYPE_PREFIX));

        expect(testTypes.length).toBe(3);
        expect(testTypes[0]?.name).toContain('order_a');
        expect(testTypes[1]?.name).toContain('order_b');
        expect(testTypes[2]?.name).toContain('order_z');
      });
    });

    describe('findFleetTypesWithCounts', () => {
      it('should return fleet types with doctrine counts', async () => {
        const fleetType = await createTestFleetType('with_counts');
        const doctrine1 = await createTestDoctrine('count_1');
        const doctrine2 = await createTestDoctrine('count_2');

        await createFleetTypeDoctrineAssignment(fleetType.id, doctrine1.id);
        await createFleetTypeDoctrineAssignment(fleetType.id, doctrine2.id);

        const fleetTypes = await findFleetTypesWithCounts(false);
        const testType = fleetTypes.find((ft) => ft.id === fleetType.id);

        expect(testType).not.toBeUndefined();
        expect(testType?.doctrine_count).toBe(2);
        expect(testType?.active_doctrine_count).toBe(2);
      });

      it('should count only active doctrines in active_doctrine_count', async () => {
        const fleetType = await createTestFleetType('active_count');
        const activeDoctrine = await createTestDoctrine('active_doc');
        const inactiveDoctrine = await createTestDoctrine('inactive_doc');
        await queryRaw(`UPDATE bb.doctrines SET is_active = false WHERE id = $1`, [inactiveDoctrine.id]);

        await createFleetTypeDoctrineAssignment(fleetType.id, activeDoctrine.id);
        await createFleetTypeDoctrineAssignment(fleetType.id, inactiveDoctrine.id);

        const fleetTypes = await findFleetTypesWithCounts(false);
        const testType = fleetTypes.find((ft) => ft.id === fleetType.id);

        expect(testType?.doctrine_count).toBe(2);
        expect(testType?.active_doctrine_count).toBe(1);
      });
    });

    describe('updateFleetType', () => {
      it('should update fleet type name', async () => {
        const created = await createTestFleetType('update_name');
        const newName = `${TEST_FLEET_TYPE_PREFIX}${testTimestamp}_updated_name`;

        const updated = await updateFleetType(created.id, {
          name: newName,
          updated_by: TEST_CHARACTER_ID,
        });

        expect(updated).not.toBeNull();
        expect(updated?.name).toBe(newName);
      });

      it('should update is_active status', async () => {
        const created = await createTestFleetType('update_active');

        const deactivated = await updateFleetType(created.id, {
          is_active: false,
          updated_by: TEST_CHARACTER_ID,
        });

        expect(deactivated?.is_active).toBe(false);

        const reactivated = await updateFleetType(created.id, {
          is_active: true,
          updated_by: TEST_CHARACTER_ID,
        });

        expect(reactivated?.is_active).toBe(true);
      });

      it('should return null for non-existent fleet type', async () => {
        const result = await updateFleetType(999999999, {
          name: 'Should Not Exist',
          updated_by: TEST_CHARACTER_ID,
        });

        expect(result).toBeNull();
      });
    });

    describe('findFleetTypeWithDoctrineCount', () => {
      it('should return fleet type with doctrine assignment count', async () => {
        const fleetType = await createTestFleetType('doc_count');
        const doctrine = await createTestDoctrine('doc_for_count');

        await createFleetTypeDoctrineAssignment(fleetType.id, doctrine.id);

        const result = await findFleetTypeWithDoctrineCount(fleetType.id);

        expect(result).not.toBeNull();
        expect(result?.doctrine_assignment_count).toBe(1);
      });

      it('should return null for non-existent fleet type', async () => {
        const result = await findFleetTypeWithDoctrineCount(999999999);
        expect(result).toBeNull();
      });
    });

    describe('deleteFleetType', () => {
      it('should delete existing fleet type', async () => {
        const created = await createTestFleetType('to_delete');

        await deleteFleetType(created.id);

        const fetched = await findFleetTypeById(created.id);
        expect(fetched).toBeNull();
      });
    });
  });

  describe('Fleet Type Doctrine Assignments', () => {
    describe('createFleetTypeDoctrineAssignment', () => {
      it('should create fleet type doctrine assignment', async () => {
        const fleetType = await createTestFleetType('assign_ft');
        const doctrine = await createTestDoctrine('assign_doc');

        const assignment = await createFleetTypeDoctrineAssignment(fleetType.id, doctrine.id);

        expect(assignment.id).toBeGreaterThan(0);
        expect(assignment.fleet_type_id).toBe(fleetType.id);
        expect(assignment.doctrine_id).toBe(doctrine.id);
        expect(assignment.created_at).toBeDefined();
      });

      it('should throw on duplicate assignment', async () => {
        const fleetType = await createTestFleetType('dup_assign_ft');
        const doctrine = await createTestDoctrine('dup_assign_doc');

        await createFleetTypeDoctrineAssignment(fleetType.id, doctrine.id);

        await expect(createFleetTypeDoctrineAssignment(fleetType.id, doctrine.id)).rejects.toThrow();
      });
    });

    describe('findFleetTypeDoctrines', () => {
      it('should return all doctrines assigned to fleet type', async () => {
        const fleetType = await createTestFleetType('find_ftd');
        const doctrine1 = await createTestDoctrine('find_doc_1');
        const doctrine2 = await createTestDoctrine('find_doc_2');

        await createFleetTypeDoctrineAssignment(fleetType.id, doctrine1.id);
        await createFleetTypeDoctrineAssignment(fleetType.id, doctrine2.id);

        const doctrines = await findFleetTypeDoctrines(fleetType.id);

        expect(doctrines.length).toBe(2);
        expect(doctrines.some((d) => d.id === doctrine1.id)).toBe(true);
        expect(doctrines.some((d) => d.id === doctrine2.id)).toBe(true);
      });

      it('should return empty array for fleet type with no doctrines', async () => {
        const fleetType = await createTestFleetType('empty_ftd');

        const doctrines = await findFleetTypeDoctrines(fleetType.id);

        expect(doctrines).toEqual([]);
      });
    });

    describe('deleteFleetTypeDoctrineAssignment', () => {
      it('should delete existing assignment', async () => {
        const fleetType = await createTestFleetType('del_assign_ft');
        const doctrine = await createTestDoctrine('del_assign_doc');

        await createFleetTypeDoctrineAssignment(fleetType.id, doctrine.id);

        const deletedCount = await deleteFleetTypeDoctrineAssignment(fleetType.id, doctrine.id);

        expect(deletedCount).toBe(1);

        const remaining = await findFleetTypeDoctrines(fleetType.id);
        expect(remaining.length).toBe(0);
      });

      it('should return 0 for non-existent assignment', async () => {
        const deletedCount = await deleteFleetTypeDoctrineAssignment(999999, 999999);
        expect(deletedCount).toBe(0);
      });
    });
  });

  describe('Fleet CRUD', () => {
    describe('createFleet', () => {
      it('should create a new fleet with all fields', async () => {
        const fleetType = await createTestFleetType('create_fleet_ft');
        const fc = await createTestFleetCommander('create_fleet_fc');
        const scheduledAt = new Date(Date.now() + 3600000);

        const data: CreateFleetData = {
          scheduled_at: scheduledAt,
          timezone: 'America/New_York',
          duration_minutes: 180,
          fleet_type_id: fleetType.id,
          fc_id: fc.id,
          title: `${TEST_PREFIX}${testTimestamp}_create`,
          description: 'Test fleet description',
          staging_system: 'Amarr',
          comms_channel: 'Fleet Voice',
          created_by: TEST_CHARACTER_ID,
        };

        const fleet = await createFleet(data);

        expect(fleet.id).toBeGreaterThan(0);
        expect(fleet.title).toBe(data.title);
        expect(fleet.timezone).toBe('America/New_York');
        expect(fleet.duration_minutes).toBe(180);
        expect(fleet.staging_system).toBe('Amarr');
        expect(fleet.comms_channel).toBe('Fleet Voice');
        expect(fleet.status).toBe('scheduled');
        expect(fleet.fleet_type_name).toBe(fleetType.name);
        expect(fleet.fc_name).toBe(fc.name);
      });

      it('should create fleet with null optional fields', async () => {
        const fleetType = await createTestFleetType('create_null_ft');
        const fc = await createTestFleetCommander('create_null_fc');

        const data: CreateFleetData = {
          scheduled_at: new Date(Date.now() + 3600000),
          timezone: 'UTC',
          duration_minutes: 60,
          fleet_type_id: fleetType.id,
          fc_id: fc.id,
          title: null,
          description: null,
          staging_system: null,
          comms_channel: null,
          created_by: TEST_CHARACTER_ID,
        };

        const fleet = await createFleet(data);

        expect(fleet.id).toBeGreaterThan(0);
        expect(fleet.title).toBeNull();
        expect(fleet.description).toBeNull();
        expect(fleet.staging_system).toBeNull();
        expect(fleet.comms_channel).toBeNull();
      });
    });

    describe('findFleetById', () => {
      it('should return fleet with relations when it exists', async () => {
        const fleetType = await createTestFleetType('find_fleet_ft');
        const fc = await createTestFleetCommander('find_fleet_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'find_by_id');

        const fleet = await findFleetById(testFleet.id);

        expect(fleet).not.toBeNull();
        expect(fleet?.id).toBe(testFleet.id);
        expect(fleet?.fleet_type_name).toBe(fleetType.name);
        expect(fleet?.fc_name).toBe(fc.name);
        expect(fleet?.fc_character_id).toBe(fc.characterId);
      });

      it('should return null for non-existent id', async () => {
        const fleet = await findFleetById(999999999);
        expect(fleet).toBeNull();
      });
    });

    describe('findFleetByIdBasic', () => {
      it('should return basic fleet data without relations', async () => {
        const fleetType = await createTestFleetType('find_basic_ft');
        const fc = await createTestFleetCommander('find_basic_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'find_basic');

        const fleet = await findFleetByIdBasic(testFleet.id);

        expect(fleet).not.toBeNull();
        expect(fleet?.id).toBe(testFleet.id);
        expect(fleet?.fleet_type_id).toBe(fleetType.id);
        expect(fleet?.fc_id).toBe(fc.id);
        expect((fleet as Record<string, unknown>)?.fleet_type_name).toBeUndefined();
      });

      it('should return null for non-existent id', async () => {
        const fleet = await findFleetByIdBasic(999999999);
        expect(fleet).toBeNull();
      });
    });

    describe('updateFleet', () => {
      it('should update fleet fields', async () => {
        const fleetType = await createTestFleetType('update_fleet_ft');
        const fc = await createTestFleetCommander('update_fleet_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'update');

        const newTitle = `${TEST_PREFIX}${testTimestamp}_updated`;
        const updated = await updateFleet(testFleet.id, {
          title: newTitle,
          description: 'Updated description',
          staging_system: 'Dodixie',
          updated_by: TEST_CHARACTER_ID,
        });

        expect(updated.title).toBe(newTitle);
        expect(updated.description).toBe('Updated description');
        expect(updated.staging_system).toBe('Dodixie');
      });

      it('should update fleet status', async () => {
        const fleetType = await createTestFleetType('update_status_ft');
        const fc = await createTestFleetCommander('update_status_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'update_status');

        const updated = await updateFleet(testFleet.id, {
          status: 'in_progress',
          actual_start_time: new Date(),
          updated_by: TEST_CHARACTER_ID,
        });

        expect(updated.status).toBe('in_progress');
        expect(updated.actual_start_time).not.toBeNull();
      });

      it('should update participant count', async () => {
        const fleetType = await createTestFleetType('update_count_ft');
        const fc = await createTestFleetCommander('update_count_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'update_count');

        const updated = await updateFleet(testFleet.id, {
          participant_count: 25,
          updated_by: TEST_CHARACTER_ID,
        });

        expect(updated.participant_count).toBe(25);
      });

      it('should throw for non-existent fleet', async () => {
        await expect(
          updateFleet(999999999, {
            title: 'Should Not Exist',
            updated_by: TEST_CHARACTER_ID,
          })
        ).rejects.toThrow();
      });
    });

    describe('cancelFleet', () => {
      it('should set fleet status to cancelled', async () => {
        const fleetType = await createTestFleetType('cancel_ft');
        const fc = await createTestFleetCommander('cancel_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'to_cancel');

        const cancelled = await cancelFleet(testFleet.id, TEST_CHARACTER_ID);

        expect(cancelled.status).toBe('cancelled');
        expect(cancelled.updated_by).toBe(TEST_CHARACTER_ID);
      });

      it('should throw for non-existent fleet', async () => {
        await expect(cancelFleet(999999999, TEST_CHARACTER_ID)).rejects.toThrow();
      });
    });
  });

  describe('Fleet Status Queries', () => {
    describe('findFleetsForImminentAlert', () => {
      it('should find scheduled fleets within time window', async () => {
        const fleetType = await createTestFleetType('imminent_ft');
        const fc = await createTestFleetCommander('imminent_fc');
        const now = new Date();
        const alertThreshold = new Date(now.getTime() + 30 * 60000);

        const scheduledAt = new Date(now.getTime() + 15 * 60000);
        await createTestFleet(fleetType, fc, 'imminent', { scheduled_at: scheduledAt }, { skipNotificationFlags: true });

        const fleets = await findFleetsForImminentAlert(now, alertThreshold);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(1);
        expect(testFleets[0]?.imminent_notified_at).toBeNull();
      });

      it('should not find fleets already notified', async () => {
        const fleetType = await createTestFleetType('notified_ft');
        const fc = await createTestFleetCommander('notified_fc');
        const now = new Date();
        const alertThreshold = new Date(now.getTime() + 30 * 60000);

        const scheduledAt = new Date(now.getTime() + 15 * 60000);
        const testFleet = await createTestFleet(fleetType, fc, 'already_notified', { scheduled_at: scheduledAt }, { skipNotificationFlags: true });

        await updateFleetImminentNotified(testFleet.id, now);

        const fleets = await findFleetsForImminentAlert(now, alertThreshold);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(0);
      });

      it('should not find fleets outside time window', async () => {
        const fleetType = await createTestFleetType('outside_ft');
        const fc = await createTestFleetCommander('outside_fc');
        const now = new Date();
        const alertThreshold = new Date(now.getTime() + 30 * 60000);

        const scheduledAt = new Date(now.getTime() + 60 * 60000);
        await createTestFleet(fleetType, fc, 'outside_window', { scheduled_at: scheduledAt }, { skipNotificationFlags: true });

        const fleets = await findFleetsForImminentAlert(now, alertThreshold);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(0);
      });
    });

    describe('updateFleetImminentNotified', () => {
      it('should set imminent_notified_at timestamp', async () => {
        const fleetType = await createTestFleetType('set_imminent_ft');
        const fc = await createTestFleetCommander('set_imminent_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'set_imminent');
        const now = new Date();

        await updateFleetImminentNotified(testFleet.id, now);

        const updated = await findFleetById(testFleet.id);
        expect(updated?.imminent_notified_at).not.toBeNull();
      });
    });

    describe('findFleetsToStart', () => {
      it('should find scheduled fleets at or past scheduled time', async () => {
        const fleetType = await createTestFleetType('to_start_ft');
        const fc = await createTestFleetCommander('to_start_fc');
        const now = new Date();

        const pastScheduledAt = new Date(now.getTime() - 5 * 60000);
        await createTestFleet(fleetType, fc, 'to_start', { scheduled_at: pastScheduledAt, status: 'scheduled' });

        const fleets = await findFleetsToStart(now);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(1);
      });

      it('should not find future scheduled fleets', async () => {
        const fleetType = await createTestFleetType('future_ft');
        const fc = await createTestFleetCommander('future_fc');
        const now = new Date();

        const futureScheduledAt = new Date(now.getTime() + 60 * 60000);
        await createTestFleet(fleetType, fc, 'future', { scheduled_at: futureScheduledAt, status: 'scheduled' });

        const fleets = await findFleetsToStart(now);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(0);
      });
    });

    describe('updateFleetStarted', () => {
      it('should set status to in_progress with notification', async () => {
        const fleetType = await createTestFleetType('started_ft');
        const fc = await createTestFleetCommander('started_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'started');
        const now = new Date();

        await updateFleetStarted(testFleet.id, now, true);

        const updated = await findFleetById(testFleet.id);
        expect(updated?.status).toBe('in_progress');
        expect(updated?.started_notified_at).not.toBeNull();
      });

      it('should set status to in_progress without notification', async () => {
        const fleetType = await createTestFleetType('started_no_notif_ft');
        const fc = await createTestFleetCommander('started_no_notif_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'started_no_notif', {}, { skipNotificationFlags: true });
        const now = new Date();

        await updateFleetStarted(testFleet.id, now, false);

        const updated = await findFleetById(testFleet.id);
        expect(updated?.status).toBe('in_progress');
        expect(updated?.started_notified_at).toBeNull();
      });
    });

    describe('findInProgressFleets', () => {
      it('should find all in_progress fleets', async () => {
        const fleetType = await createTestFleetType('in_progress_ft');
        const fc = await createTestFleetCommander('in_progress_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'in_progress');

        await updateFleet(testFleet.id, {
          status: 'in_progress',
          updated_by: TEST_CHARACTER_ID,
        });

        const fleets = await findInProgressFleets();

        expect(fleets.some((f) => f.id === testFleet.id)).toBe(true);
      });

      it('should not include scheduled or completed fleets', async () => {
        const fleetType = await createTestFleetType('not_in_progress_ft');
        const fc = await createTestFleetCommander('not_in_progress_fc');
        const scheduled = await createTestFleet(fleetType, fc, 'scheduled_only');
        const completed = await createTestFleet(fleetType, fc, 'completed_only');

        await updateFleet(completed.id, {
          status: 'completed',
          updated_by: TEST_CHARACTER_ID,
        });

        const fleets = await findInProgressFleets();

        expect(fleets.some((f) => f.id === scheduled.id)).toBe(false);
        expect(fleets.some((f) => f.id === completed.id)).toBe(false);
      });
    });

    describe('updateFleetsCompleted', () => {
      it('should update multiple fleets to completed status', async () => {
        const fleetType = await createTestFleetType('complete_multi_ft');
        const fc = await createTestFleetCommander('complete_multi_fc');
        const fleet1 = await createTestFleet(fleetType, fc, 'complete_1');
        const fleet2 = await createTestFleet(fleetType, fc, 'complete_2');

        await updateFleet(fleet1.id, { status: 'in_progress', updated_by: TEST_CHARACTER_ID });
        await updateFleet(fleet2.id, { status: 'in_progress', updated_by: TEST_CHARACTER_ID });

        const now = new Date();
        const updatedCount = await updateFleetsCompleted([fleet1.id, fleet2.id], now);

        expect(updatedCount).toBe(2);

        const updated1 = await findFleetById(fleet1.id);
        const updated2 = await findFleetById(fleet2.id);
        expect(updated1?.status).toBe('completed');
        expect(updated2?.status).toBe('completed');
      });

      it('should return 0 for empty array', async () => {
        const updatedCount = await updateFleetsCompleted([], new Date());
        expect(updatedCount).toBe(0);
      });
    });
  });

  describe('Fleet Query Functions', () => {
    describe('findUpcomingScheduledFleets', () => {
      it('should find fleets in time window', async () => {
        const fleetType = await createTestFleetType('upcoming_ft');
        const fc = await createTestFleetCommander('upcoming_fc');
        const now = new Date();
        const windowEnd = new Date(now.getTime() + 2 * 60 * 60000);

        const scheduledAt = new Date(now.getTime() + 60 * 60000);
        await createTestFleet(fleetType, fc, 'upcoming', { scheduled_at: scheduledAt, status: 'scheduled' });

        const fleets = await findUpcomingScheduledFleets(now, windowEnd);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(1);
      });

      it('should order by scheduled_at ascending', async () => {
        const fleetType = await createTestFleetType('order_ft');
        const fc = await createTestFleetCommander('order_fc');
        const now = new Date();
        const windowEnd = new Date(now.getTime() + 3 * 60 * 60000);

        await createTestFleet(fleetType, fc, 'order_later', {
          scheduled_at: new Date(now.getTime() + 2 * 60 * 60000),
          status: 'scheduled',
        });
        await createTestFleet(fleetType, fc, 'order_earlier', {
          scheduled_at: new Date(now.getTime() + 60 * 60000),
          status: 'scheduled',
        });

        const fleets = await findUpcomingScheduledFleets(now, windowEnd);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(2);
        expect(testFleets[0]?.title).toContain('order_earlier');
        expect(testFleets[1]?.title).toContain('order_later');
      });
    });

    describe('findFleetsInTimeRange', () => {
      it('should find fleets in time range with specified statuses', async () => {
        const fleetType = await createTestFleetType('range_ft');
        const fc = await createTestFleetCommander('range_fc');
        const now = new Date();
        const searchStart = new Date(now.getTime() - 60 * 60000);
        const searchEnd = new Date(now.getTime() + 60 * 60000);

        await createTestFleet(fleetType, fc, 'in_range', { scheduled_at: now, status: 'scheduled' });

        const fleets = await findFleetsInTimeRange(searchStart, searchEnd, ['scheduled']);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(1);
      });

      it('should filter by multiple statuses', async () => {
        const fleetType = await createTestFleetType('multi_status_ft');
        const fc = await createTestFleetCommander('multi_status_fc');
        const now = new Date();
        const searchStart = new Date(now.getTime() - 60 * 60000);
        const searchEnd = new Date(now.getTime() + 60 * 60000);

        await createTestFleet(fleetType, fc, 'multi_scheduled', { scheduled_at: now, status: 'scheduled' });
        await createTestFleet(fleetType, fc, 'multi_in_progress', { scheduled_at: now, status: 'in_progress' });

        const fleets = await findFleetsInTimeRange(searchStart, searchEnd, ['scheduled', 'in_progress']);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(2);
      });
    });

    describe('findFirstFleetInTimeRange', () => {
      it('should return most recent fleet in range', async () => {
        const fleetType = await createTestFleetType('first_ft');
        const fc = await createTestFleetCommander('first_fc');
        const now = new Date();
        const searchStart = new Date(now.getTime() - 2 * 60 * 60000);
        const searchEnd = new Date(now.getTime() + 60 * 60000);

        await createTestFleet(fleetType, fc, 'first_older', {
          scheduled_at: new Date(now.getTime() - 60 * 60000),
          status: 'scheduled',
        });
        await createTestFleet(fleetType, fc, 'first_newer', { scheduled_at: now, status: 'scheduled' });

        const fleet = await findFirstFleetInTimeRange(searchStart, searchEnd, ['scheduled']);

        expect(fleet).not.toBeNull();
        expect(fleet?.title).toContain('first_newer');
      });

      it('should return null when no fleets in range', async () => {
        const searchStart = new Date(Date.now() + 100 * 24 * 60 * 60000);
        const searchEnd = new Date(Date.now() + 101 * 24 * 60 * 60000);

        const fleet = await findFirstFleetInTimeRange(searchStart, searchEnd, ['scheduled']);

        expect(fleet).toBeNull();
      });
    });

    describe('findUpcomingPublicFleets', () => {
      it('should find upcoming scheduled and in_progress fleets', async () => {
        const fleetType = await createTestFleetType('public_ft');
        const fc = await createTestFleetCommander('public_fc');

        const futureScheduledAt = new Date(Date.now() + 60 * 60000);
        await createTestFleet(fleetType, fc, 'public_upcoming', { scheduled_at: futureScheduledAt, status: 'scheduled' });

        const fleets = await findUpcomingPublicFleets(10);
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBeGreaterThanOrEqual(1);
      });

      it('should respect limit parameter', async () => {
        const fleetType = await createTestFleetType('limit_ft');
        const fc = await createTestFleetCommander('limit_fc');

        for (let i = 0; i < 5; i++) {
          const scheduledAt = new Date(Date.now() + (i + 1) * 60 * 60000);
          await createTestFleet(fleetType, fc, `limit_${i}`, { scheduled_at: scheduledAt, status: 'scheduled' });
        }

        const fleets = await findUpcomingPublicFleets(3);

        expect(fleets.length).toBeLessThanOrEqual(3);
      });
    });

    describe('findFleetsWithFilters', () => {
      it('should filter by status', async () => {
        const fleetType = await createTestFleetType('filter_status_ft');
        const fc = await createTestFleetCommander('filter_status_fc');

        const scheduled = await createTestFleet(fleetType, fc, 'filter_scheduled', { status: 'scheduled' });
        const inProgress = await createTestFleet(fleetType, fc, 'filter_in_progress', { status: 'in_progress' });

        const result = await findFleetsWithFilters({ status: 'scheduled' }, 10, 0);
        const testFleets = result.fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.every((f) => f.status === 'scheduled')).toBe(true);
        expect(testFleets.some((f) => f.id === scheduled.id)).toBe(true);
        expect(testFleets.some((f) => f.id === inProgress.id)).toBe(false);
      });

      it('should filter by fc_id', async () => {
        const fleetType = await createTestFleetType('filter_fc_ft');
        const fc1 = await createTestFleetCommander('filter_fc_1');
        const fc2 = await createTestFleetCommander('filter_fc_2');

        await createTestFleet(fleetType, fc1, 'filter_fc1_fleet');
        await createTestFleet(fleetType, fc2, 'filter_fc2_fleet');

        const result = await findFleetsWithFilters({ fc_id: fc1.id }, 10, 0);
        const testFleets = result.fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.every((f) => f.fc_id === fc1.id)).toBe(true);
      });

      it('should filter by fleet_type_id', async () => {
        const fleetType1 = await createTestFleetType('filter_ft_1');
        const fleetType2 = await createTestFleetType('filter_ft_2');
        const fc = await createTestFleetCommander('filter_ft_fc');

        await createTestFleet(fleetType1, fc, 'filter_ft1_fleet');
        await createTestFleet(fleetType2, fc, 'filter_ft2_fleet');

        const result = await findFleetsWithFilters({ fleet_type_id: fleetType1.id }, 10, 0);
        const testFleets = result.fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.every((f) => f.fleet_type_id === fleetType1.id)).toBe(true);
      });

      it('should filter by date range', async () => {
        const fleetType = await createTestFleetType('filter_date_ft');
        const fc = await createTestFleetCommander('filter_date_fc');
        const now = new Date();

        await createTestFleet(fleetType, fc, 'filter_date_in', {
          scheduled_at: new Date(now.getTime() + 60 * 60000),
        });
        await createTestFleet(fleetType, fc, 'filter_date_out', {
          scheduled_at: new Date(now.getTime() + 5 * 24 * 60 * 60000),
        });

        const result = await findFleetsWithFilters(
          {
            from_date: now,
            to_date: new Date(now.getTime() + 2 * 60 * 60000),
          },
          10,
          0
        );
        const testFleets = result.fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBe(1);
        expect(testFleets[0]?.title).toContain('filter_date_in');
      });

      it('should return correct total count with pagination', async () => {
        const fleetType = await createTestFleetType('paginate_ft');
        const fc = await createTestFleetCommander('paginate_fc');

        for (let i = 0; i < 5; i++) {
          const scheduledAt = new Date(Date.now() + (i + 1) * 60 * 60000);
          await createTestFleet(fleetType, fc, `paginate_${i}`, { scheduled_at: scheduledAt, status: 'scheduled' });
        }

        const result = await findFleetsWithFilters({ fleet_type_id: fleetType.id }, 2, 0);

        expect(result.fleets.length).toBe(2);
        expect(result.total).toBe(5);
      });
    });

    describe('findCalendarFleets', () => {
      it('should return upcoming scheduled and in_progress fleets', async () => {
        const fleetType = await createTestFleetType('calendar_ft');
        const fc = await createTestFleetCommander('calendar_fc');

        const futureScheduledAt = new Date(Date.now() + 60 * 60000);
        await createTestFleet(fleetType, fc, 'calendar', { scheduled_at: futureScheduledAt, status: 'scheduled' });

        const fleets = await findCalendarFleets();
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBeGreaterThanOrEqual(1);
      });
    });

    describe('findPublicFleets', () => {
      it('should filter by date range', async () => {
        const fleetType = await createTestFleetType('public_filter_ft');
        const fc = await createTestFleetCommander('public_filter_fc');
        const now = new Date();

        await createTestFleet(fleetType, fc, 'public_in_range', {
          scheduled_at: new Date(now.getTime() + 60 * 60000),
          status: 'scheduled',
        });

        const fleets = await findPublicFleets({
          from_date: now,
          to_date: new Date(now.getTime() + 2 * 60 * 60000),
          limit: 10,
        });
        const testFleets = fleets.filter((f) => f.title?.startsWith(TEST_PREFIX));

        expect(testFleets.length).toBeGreaterThanOrEqual(1);
      });

      it('should respect limit', async () => {
        const fleetType = await createTestFleetType('public_limit_ft');
        const fc = await createTestFleetCommander('public_limit_fc');

        for (let i = 0; i < 5; i++) {
          const scheduledAt = new Date(Date.now() + (i + 1) * 60 * 60000);
          await createTestFleet(fleetType, fc, `public_limit_${i}`, { scheduled_at: scheduledAt, status: 'scheduled' });
        }

        const fleets = await findPublicFleets({ limit: 2 });

        expect(fleets.length).toBeLessThanOrEqual(2);
      });
    });
  });

  describe('Fleet Participant Queries', () => {
    describe('createFleetParticipant', () => {
      it('should create a fleet participant', async () => {
        const fleetType = await createTestFleetType('participant_ft');
        const fc = await createTestFleetCommander('participant_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'participant');

        const data: CreateFleetParticipantData = {
          fleet_id: testFleet.id,
          character_id: '123456789',
          character_name: 'TestPilot_create',
          role: 'Hunter',
          added_by: TEST_CHARACTER_ID,
        };

        const participant = await createFleetParticipant(data);

        expect(participant.id).toBeGreaterThan(0);
        expect(participant.fleet_id).toBe(testFleet.id);
        expect(participant.character_id).toBe('123456789');
        expect(participant.character_name).toBe('TestPilot_create');
        expect(participant.role).toBe('Hunter');
      });

      it('should create participant with null role', async () => {
        const fleetType = await createTestFleetType('null_role_ft');
        const fc = await createTestFleetCommander('null_role_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'null_role');

        const data: CreateFleetParticipantData = {
          fleet_id: testFleet.id,
          character_id: '987654321',
          character_name: 'TestPilot_null_role',
          role: null,
          added_by: null,
        };

        const participant = await createFleetParticipant(data);

        expect(participant.role).toBeNull();
        expect(participant.added_by).toBeNull();
      });
    });

    describe('findFleetParticipants', () => {
      it('should return all participants for a fleet with kill counts', async () => {
        const fleetType = await createTestFleetType('find_part_ft');
        const fc = await createTestFleetCommander('find_part_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'find_part');

        await createTestParticipant(testFleet.id, 'part_1');
        await createTestParticipant(testFleet.id, 'part_2');

        const participants = await findFleetParticipants(testFleet.id);

        expect(participants.length).toBe(2);
        expect(participants[0]?.kill_count).toBe(0);
      });

      it('should return empty array for fleet with no participants', async () => {
        const fleetType = await createTestFleetType('no_part_ft');
        const fc = await createTestFleetCommander('no_part_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'no_part');

        const participants = await findFleetParticipants(testFleet.id);

        expect(participants).toEqual([]);
      });
    });

    describe('findFleetParticipantById', () => {
      it('should return participant when it exists', async () => {
        const fleetType = await createTestFleetType('part_by_id_ft');
        const fc = await createTestFleetCommander('part_by_id_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'part_by_id');
        const testParticipant = await createTestParticipant(testFleet.id, 'by_id');

        const participant = await findFleetParticipantById(testParticipant.id);

        expect(participant).not.toBeNull();
        expect(participant?.id).toBe(testParticipant.id);
      });

      it('should return null for non-existent id', async () => {
        const participant = await findFleetParticipantById(999999999);
        expect(participant).toBeNull();
      });
    });

    describe('findFleetParticipantByCharacter', () => {
      it('should find participant by fleet and character id', async () => {
        const fleetType = await createTestFleetType('by_char_ft');
        const fc = await createTestFleetCommander('by_char_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'by_char');
        const testParticipant = await createTestParticipant(testFleet.id, 'by_char');

        const participant = await findFleetParticipantByCharacter(
          testFleet.id,
          testParticipant.characterId
        );

        expect(participant).not.toBeNull();
        expect(participant?.character_id).toBe(testParticipant.characterId);
      });

      it('should return null for non-existent character in fleet', async () => {
        const fleetType = await createTestFleetType('no_char_ft');
        const fc = await createTestFleetCommander('no_char_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'no_char');

        const participant = await findFleetParticipantByCharacter(testFleet.id, '999999999');

        expect(participant).toBeNull();
      });
    });

    describe('findFleetParticipantWithFleet', () => {
      it('should return participant with FC character id', async () => {
        const fleetType = await createTestFleetType('with_fleet_ft');
        const fc = await createTestFleetCommander('with_fleet_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'with_fleet');
        const testParticipant = await createTestParticipant(testFleet.id, 'with_fleet');

        const participant = await findFleetParticipantWithFleet(testParticipant.id);

        expect(participant).not.toBeNull();
        expect(participant?.fc_character_id).toBe(fc.characterId);
      });

      it('should return null for non-existent id', async () => {
        const participant = await findFleetParticipantWithFleet(999999999);
        expect(participant).toBeNull();
      });
    });

    describe('findFleetHunterById', () => {
      it('should find hunter by id and fleet id', async () => {
        const fleetType = await createTestFleetType('hunter_ft');
        const fc = await createTestFleetCommander('hunter_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'hunter');
        const testParticipant = await createTestParticipant(testFleet.id, 'hunter');

        const hunter = await findFleetHunterById(testParticipant.id, testFleet.id);

        expect(hunter).not.toBeNull();
        expect(hunter?.id).toBe(testParticipant.id);
      });

      it('should return null for wrong fleet id', async () => {
        const fleetType = await createTestFleetType('wrong_fleet_ft');
        const fc = await createTestFleetCommander('wrong_fleet_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'wrong_fleet');
        const testParticipant = await createTestParticipant(testFleet.id, 'wrong_fleet');

        const hunter = await findFleetHunterById(testParticipant.id, 999999999);

        expect(hunter).toBeNull();
      });
    });

    describe('deleteFleetParticipant', () => {
      it('should delete existing participant', async () => {
        const fleetType = await createTestFleetType('del_part_ft');
        const fc = await createTestFleetCommander('del_part_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'del_part');
        const testParticipant = await createTestParticipant(testFleet.id, 'del_part');

        await deleteFleetParticipant(testParticipant.id);

        const deleted = await findFleetParticipantById(testParticipant.id);
        expect(deleted).toBeNull();
      });
    });
  });

  describe('Fleet Kill Queries', () => {
    describe('createFleetKill', () => {
      it('should create a fleet kill with required fields', async () => {
        const fleetType = await createTestFleetType('kill_ft');
        const fc = await createTestFleetCommander('kill_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'kill');

        const data: CreateFleetKillData = {
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/123456/',
          drop_number: 1,
          added_by: TEST_CHARACTER_ID,
        };

        const kill = await createFleetKill(data);

        expect(kill.id).toBeGreaterThan(0);
        expect(kill.fleet_id).toBe(testFleet.id);
        expect(kill.killmail_id).toBe(data.killmail_id);
        expect(kill.zkill_url).toBe(data.zkill_url);
        expect(kill.drop_number).toBe(1);
      });

      it('should create fleet kill with all optional fields', async () => {
        const fleetType = await createTestFleetType('full_kill_ft');
        const fc = await createTestFleetCommander('full_kill_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'full_kill');
        const hunter = await createTestParticipant(testFleet.id, 'full_kill_hunter');

        const data: CreateFleetKillData = {
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/654321/',
          killmail_hash: 'abc123',
          hunter_id: hunter.id,
          drop_number: 2,
          zkb_location_id: 30000142,
          zkb_total_value: '1000000000',
          zkb_fitted_value: '500000000',
          zkb_dropped_value: '300000000',
          zkb_destroyed_value: '700000000',
          kill_time: new Date(),
          solar_system_id: 30000142,
          victim_character_id: '98000001',
          victim_character_name: 'Victim Name',
          victim_corporation_id: 98000002,
          victim_corporation_name: 'Victim Corp',
          victim_alliance_id: 99000001,
          victim_alliance_name: 'Victim Alliance',
          victim_ship_type_id: 11567,
          victim_ship_name: 'Orca',
          dropped_items: [{ type_id: 123, quantity: 5 }],
          added_by: TEST_CHARACTER_ID,
        };

        const kill = await createFleetKill(data);

        expect(kill.victim_character_name).toBe('Victim Name');
        expect(kill.victim_ship_name).toBe('Orca');
        expect(kill.zkb_total_value).toBe('1000000000');
        expect(kill.hunter_id).toBe(hunter.id);
      });
    });

    describe('findFleetKills', () => {
      it('should return all kills for a fleet', async () => {
        const fleetType = await createTestFleetType('find_kills_ft');
        const fc = await createTestFleetCommander('find_kills_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'find_kills');

        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/1/',
          drop_number: 1,
          added_by: TEST_CHARACTER_ID,
        });
        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/2/',
          drop_number: 1,
          added_by: TEST_CHARACTER_ID,
        });

        const kills = await findFleetKills(testFleet.id);

        expect(kills.length).toBe(2);
      });

      it('should filter by drop number', async () => {
        const fleetType = await createTestFleetType('drop_filter_ft');
        const fc = await createTestFleetCommander('drop_filter_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'drop_filter');

        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/d1/',
          drop_number: 1,
          added_by: TEST_CHARACTER_ID,
        });
        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/d2/',
          drop_number: 2,
          added_by: TEST_CHARACTER_ID,
        });

        const kills = await findFleetKills(testFleet.id, 1);

        expect(kills.length).toBe(1);
        expect(kills[0]?.drop_number).toBe(1);
      });

      it('should filter by hunter id', async () => {
        const fleetType = await createTestFleetType('hunter_filter_ft');
        const fc = await createTestFleetCommander('hunter_filter_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'hunter_filter');
        const hunter = await createTestParticipant(testFleet.id, 'hunter_filter');

        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/h1/',
          drop_number: 1,
          hunter_id: hunter.id,
          added_by: TEST_CHARACTER_ID,
        });
        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/h2/',
          drop_number: 1,
          hunter_id: null,
          added_by: TEST_CHARACTER_ID,
        });

        const kills = await findFleetKills(testFleet.id, undefined, hunter.id);

        expect(kills.length).toBe(1);
        expect(kills[0]?.hunter_id).toBe(hunter.id);
      });

      it('should include hunter name and role', async () => {
        const fleetType = await createTestFleetType('hunter_info_ft');
        const fc = await createTestFleetCommander('hunter_info_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'hunter_info');
        const hunter = await createTestParticipant(testFleet.id, 'hunter_info');

        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/hi/',
          drop_number: 1,
          hunter_id: hunter.id,
          added_by: TEST_CHARACTER_ID,
        });

        const kills = await findFleetKills(testFleet.id);

        expect(kills[0]?.hunter_name).not.toBeNull();
        expect(kills[0]?.hunter_role).toBe('Hunter');
      });
    });

    describe('findFleetKillByKillmailId', () => {
      it('should find kill by fleet and killmail id', async () => {
        const fleetType = await createTestFleetType('by_km_id_ft');
        const fc = await createTestFleetCommander('by_km_id_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'by_km_id');
        const killmailId = generateKillmailId();

        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: killmailId,
          zkill_url: 'https://zkillboard.com/kill/bykmid/',
          drop_number: 1,
          added_by: TEST_CHARACTER_ID,
        });

        const kill = await findFleetKillByKillmailId(testFleet.id, killmailId);

        expect(kill).not.toBeNull();
        expect(kill?.killmail_id).toBe(killmailId);
      });

      it('should return null for non-existent killmail', async () => {
        const kill = await findFleetKillByKillmailId(999999999, '999999999999');
        expect(kill).toBeNull();
      });
    });

    describe('getFleetKillStats', () => {
      it('should return kill statistics for a fleet', async () => {
        const fleetType = await createTestFleetType('stats_ft');
        const fc = await createTestFleetCommander('stats_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'stats');

        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/s1/',
          drop_number: 1,
          zkb_total_value: '1000000000',
          zkb_dropped_value: '500000000',
          added_by: TEST_CHARACTER_ID,
        });
        await createFleetKill({
          fleet_id: testFleet.id,
          killmail_id: generateKillmailId(),
          zkill_url: 'https://zkillboard.com/kill/s2/',
          drop_number: 2,
          zkb_total_value: '2000000000',
          zkb_dropped_value: '1000000000',
          added_by: TEST_CHARACTER_ID,
        });

        const stats = await getFleetKillStats(testFleet.id);

        expect(stats.total_kills).toBe(2);
        expect(stats.total_drops).toBe(2);
        expect(stats.total_value).toBe('3000000000');
        expect(stats.total_dropped).toBe('1500000000');
      });

      it('should return zero stats for fleet with no kills', async () => {
        const fleetType = await createTestFleetType('no_stats_ft');
        const fc = await createTestFleetCommander('no_stats_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'no_stats');

        const stats = await getFleetKillStats(testFleet.id);

        expect(stats.total_kills).toBe(0);
        expect(stats.total_drops).toBe(0);
        expect(stats.total_value).toBeNull();
        expect(stats.total_dropped).toBeNull();
      });
    });
  });

  describe('Fleet Commander Queries', () => {
    describe('findAllFleetCommanders', () => {
      it('should return all fleet commanders', async () => {
        await createTestFleetCommander('all_fc_1');
        await createTestFleetCommander('all_fc_2');

        const commanders = await findAllFleetCommanders();
        const testCommanders = commanders.filter((fc) =>
          fc.main_character_name.startsWith(TEST_FC_PREFIX)
        );

        expect(testCommanders.length).toBeGreaterThanOrEqual(2);
      });
    });

    describe('findActiveFleetCommanderById', () => {
      it('should return active fleet commander', async () => {
        const created = await createTestFleetCommander('active_fc');

        const fc = await findActiveFleetCommanderById(created.id);

        expect(fc).not.toBeNull();
        expect(fc?.id).toBe(created.id);
        expect(fc?.status.toLowerCase()).toBe('active');
      });

      it('should return null for inactive fleet commander', async () => {
        const created = await createTestFleetCommander('inactive_fc');
        await queryRaw(`UPDATE bb.fleet_commanders SET status = 'Inactive' WHERE id = $1`, [created.id]);

        const fc = await findActiveFleetCommanderById(created.id);

        expect(fc).toBeNull();
      });

      it('should return null for non-existent id', async () => {
        const fc = await findActiveFleetCommanderById(999999999);
        expect(fc).toBeNull();
      });
    });
  });

  describe('Fleet Signup Queries', () => {
    describe('findFleetForSignup', () => {
      it('should return fleet with participants for signup', async () => {
        const fleetType = await createTestFleetType('signup_ft');
        const fc = await createTestFleetCommander('signup_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'signup');

        await createTestParticipant(testFleet.id, 'signup_1');
        await createTestParticipant(testFleet.id, 'signup_2');

        const result = await findFleetForSignup(testFleet.id);

        expect(result).not.toBeNull();
        expect(result?.fleet.id).toBe(testFleet.id);
        expect(result?.fleet.fleet_type_name).toBe(fleetType.name);
        expect(result?.fleet.fc_name).toBe(fc.name);
        expect(result?.participants.length).toBe(2);
      });

      it('should return null for non-existent fleet', async () => {
        const result = await findFleetForSignup(999999999);
        expect(result).toBeNull();
      });

      it('should return empty participants array for fleet without participants', async () => {
        const fleetType = await createTestFleetType('no_signup_ft');
        const fc = await createTestFleetCommander('no_signup_fc');
        const testFleet = await createTestFleet(fleetType, fc, 'no_signup');

        const result = await findFleetForSignup(testFleet.id);

        expect(result).not.toBeNull();
        expect(result?.participants).toEqual([]);
      });
    });
  });
});
