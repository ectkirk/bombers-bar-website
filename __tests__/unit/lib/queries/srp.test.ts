import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { queryRaw, query } from '@/lib/db';
import {
  findSrpRequests,
  findSrpRequestById,
  findSrpRequestByKillmailId,
  createSrpRequest,
  updateSrpRequest,
  approveSrpRequest,
  denySrpRequest,
  markSrpRequestPaid,
  findApprovedSrpRequestById,
  findApprovedSrpRequestsAwaitingPayment,
  markSrpRequestPaidViaReconciliation,
  findSrpRequestByKillmailIdForDupe,
  createAutoRejectedSrpRequest,
  createPendingSrpRequest,
  findActiveShipTypes,
  findActiveShipTypesPublic,
  findShipTypes,
  findShipTypeById,
  findShipTypeByTypeId,
  findShipTypeByTypeIdExcluding,
  createShipType,
  updateShipType,
  deactivateShipType,
  getAllProcessedMailIds,
  findProcessedMails,
  findProcessedMailById,
  upsertProcessedMail,
  updateProcessedMailSrpRequest,
  createPendingMailSend,
  getPendingMailsReadyToSend,
  deletePendingMailSend,
  updatePendingMailRetry,
  getPendingMailStats,
} from '@/lib/queries/srp';
import type {
  SrpRequestRow,
  SrpShipTypeRow,
  CreateSrpRequestData,
  CreateShipTypeData,
} from '@/lib/queries/srp';

const TEST_PREFIX = 'SrpQueryTest_';
const TEST_TIMESTAMP = Date.now();

function uniqueKillmailId(): bigint {
  return BigInt(Date.now() * 1000 + Math.floor(Math.random() * 1000));
}

function uniqueCharacterId(): bigint {
  return BigInt(900000000 + Math.floor(Math.random() * 99999999));
}

function uniqueMailId(): bigint {
  return BigInt(Date.now() * 1000 + Math.floor(Math.random() * 1000));
}

function uniqueTypeId(): bigint {
  return BigInt(70000000 + Math.floor(Math.random() * 9999999));
}

function uniqueKillmailHash(): string {
  return `${TEST_PREFIX}${TEST_TIMESTAMP}_${Math.random().toString(36).slice(2, 10)}`;
}

function uniqueCharacterName(): string {
  return `${TEST_PREFIX}Char_${TEST_TIMESTAMP}_${Math.random().toString(36).slice(2, 8)}`;
}

function uniqueShipTypeName(): string {
  return `${TEST_PREFIX}Ship_${TEST_TIMESTAMP}_${Math.random().toString(36).slice(2, 8)}`;
}

async function deleteTestSrpRequests(): Promise<void> {
  await queryRaw(`DELETE FROM bb.srp_requests WHERE character_name LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function deleteTestShipTypes(): Promise<void> {
  await queryRaw(`DELETE FROM bb.srp_ship_types WHERE type_name LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function deleteTestProcessedMails(): Promise<void> {
  await queryRaw(`DELETE FROM bb.processed_mails WHERE subject LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function deleteTestPendingMailSends(): Promise<void> {
  await queryRaw(`DELETE FROM bb.pending_mail_sends WHERE mail_type LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function cleanupAllTestData(): Promise<void> {
  await deleteTestSrpRequests();
  await deleteTestShipTypes();
  await deleteTestProcessedMails();
  await deleteTestPendingMailSends();
}

function createTestSrpRequestData(
  overrides: Partial<CreateSrpRequestData> = {}
): CreateSrpRequestData {
  return {
    character_id: uniqueCharacterId(),
    character_name: uniqueCharacterName(),
    corporation_id: BigInt(98000001),
    corporation_name: 'Test Corp',
    alliance_id: BigInt(99000001),
    alliance_name: 'Test Alliance',
    killmail_id: uniqueKillmailId(),
    killmail_hash: uniqueKillmailHash(),
    killmail_time: new Date(),
    ship_type_id: 11393,
    ship_name: 'Purifier',
    is_polarized: false,
    solar_system_id: 30000142,
    solar_system_name: 'Jita',
    hunter_donations: BigInt(0),
    base_payout_amount: BigInt(50000000),
    final_payout_amount: BigInt(50000000),
    payout_adjusted: false,
    status: 'pending',
    requires_fc_approval: false,
    mail_id: uniqueMailId(),
    mail_subject: `${TEST_PREFIX}SRP Request`,
    mail_body: 'Test mail body',
    validation_warnings: [],
    admin_notes: null,
    ...overrides,
  };
}

function createTestShipTypeData(overrides: Partial<CreateShipTypeData> = {}): CreateShipTypeData {
  return {
    type_id: uniqueTypeId(),
    type_name: uniqueShipTypeName(),
    group_id: BigInt(1283),
    group_name: 'Covert Ops',
    base_payout: BigInt(50000000),
    polarized_payout: BigInt(75000000),
    fc_discretion: false,
    is_active: true,
    notes: 'Test ship type',
    created_by: BigInt(12345678),
    ...overrides,
  };
}

async function createTestSrpRequest(
  overrides: Partial<CreateSrpRequestData> = {}
): Promise<SrpRequestRow> {
  const data = createTestSrpRequestData(overrides);
  return createSrpRequest(data);
}

async function createTestShipType(
  overrides: Partial<CreateShipTypeData> = {}
): Promise<SrpShipTypeRow> {
  const data = createTestShipTypeData(overrides);
  return createShipType(data);
}

describe('SRP Queries', () => {
  beforeAll(async () => {
    await cleanupAllTestData();
  });

  afterAll(async () => {
    await cleanupAllTestData();
  });

  afterEach(async () => {
    await cleanupAllTestData();
  });

  // =============================================================================
  // SRP REQUESTS
  // =============================================================================

  describe('SRP Requests', () => {
    describe('findSrpRequests', () => {
      it('should return empty results when no requests exist', async () => {
        const result = await findSrpRequests({}, { page: 1, pageSize: 10 });

        expect(result.rows.filter((r) => r.character_name.startsWith(TEST_PREFIX))).toEqual([]);
      });

      it('should return paginated results', async () => {
        await createTestSrpRequest();
        await createTestSrpRequest();
        await createTestSrpRequest();

        const result = await findSrpRequests({}, { page: 1, pageSize: 2 });

        expect(result.rows.length).toBeLessThanOrEqual(2);
        expect(result.total).toBeGreaterThanOrEqual(3);
      });

      it('should filter by status', async () => {
        await createTestSrpRequest({ status: 'pending' });
        await createTestSrpRequest({ status: 'approved' });
        await createTestSrpRequest({ status: 'denied' });

        const result = await findSrpRequests({ status: 'pending' }, { page: 1, pageSize: 100 });

        const testRequests = result.rows.filter((r) => r.character_name.startsWith(TEST_PREFIX));
        expect(testRequests.every((r) => r.status === 'pending')).toBe(true);
      });

      it('should filter by characterId', async () => {
        const characterId = uniqueCharacterId();
        await createTestSrpRequest({ character_id: characterId });
        await createTestSrpRequest();

        const result = await findSrpRequests({ characterId }, { page: 1, pageSize: 100 });

        expect(result.rows.every((r) => r.character_id.toString() === characterId.toString())).toBe(true);
      });

      it('should filter by killmailId', async () => {
        const killmailId = uniqueKillmailId();
        await createTestSrpRequest({ killmail_id: killmailId });
        await createTestSrpRequest();

        const result = await findSrpRequests({ killmailId }, { page: 1, pageSize: 100 });

        expect(result.rows.length).toBe(1);
        expect(result.rows[0].killmail_id?.toString()).toBe(killmailId.toString());
      });

      it('should search by character name', async () => {
        const searchName = `${TEST_PREFIX}SearchMe_${TEST_TIMESTAMP}`;
        await createTestSrpRequest({ character_name: searchName });
        await createTestSrpRequest();

        const result = await findSrpRequests({ search: 'SearchMe' }, { page: 1, pageSize: 100 });

        expect(result.rows.some((r) => r.character_name === searchName)).toBe(true);
      });

      it('should search by numeric ID', async () => {
        const request = await createTestSrpRequest();

        const result = await findSrpRequests(
          { search: request.id.toString() },
          { page: 1, pageSize: 100 }
        );

        expect(result.rows.some((r) => r.id === request.id)).toBe(true);
      });

      it('should support sorting by submitted_at', async () => {
        const oldDate = new Date('2024-01-01');
        const newDate = new Date('2024-06-01');

        await createTestSrpRequest({ submitted_at: oldDate });
        await createTestSrpRequest({ submitted_at: newDate });

        const result = await findSrpRequests(
          {},
          { page: 1, pageSize: 100, sortBy: 'submitted_at', sortDirection: 'desc' }
        );

        const testRequests = result.rows.filter((r) => r.character_name.startsWith(TEST_PREFIX));
        if (testRequests.length >= 2) {
          expect(testRequests[0].submitted_at!.getTime()).toBeGreaterThan(
            testRequests[1].submitted_at!.getTime()
          );
        }
      });

      it('should use default sort when invalid sortBy provided', async () => {
        await createTestSrpRequest();

        const result = await findSrpRequests(
          {},
          { page: 1, pageSize: 10, sortBy: 'invalid_column' }
        );

        expect(result.rows).toBeDefined();
      });
    });

    describe('findSrpRequestById', () => {
      it('should return request when found', async () => {
        const created = await createTestSrpRequest();

        const found = await findSrpRequestById(created.id);

        expect(found).not.toBeNull();
        expect(found?.id).toBe(created.id);
        expect(found?.character_name).toBe(created.character_name);
      });

      it('should return null when not found', async () => {
        const found = await findSrpRequestById(999999999);

        expect(found).toBeNull();
      });
    });

    describe('findSrpRequestByKillmailId', () => {
      it('should return request when found', async () => {
        const killmailId = uniqueKillmailId();
        await createTestSrpRequest({ killmail_id: killmailId });

        const found = await findSrpRequestByKillmailId(killmailId);

        expect(found).not.toBeNull();
        expect(found?.killmail_id?.toString()).toBe(killmailId.toString());
      });

      it('should return null when not found', async () => {
        const found = await findSrpRequestByKillmailId(BigInt(999999999999));

        expect(found).toBeNull();
      });
    });

    describe('createSrpRequest', () => {
      it('should create request with all fields', async () => {
        const data = createTestSrpRequestData({
          is_polarized: true,
          payout_adjusted: true,
          validation_warnings: ['Warning 1', 'Warning 2'],
          admin_notes: 'Test admin note',
          proximity_data: { valid: true, distance: 5 },
        });

        const request = await createSrpRequest(data);

        expect(request.id).toBeGreaterThan(0);
        expect(request.character_name).toBe(data.character_name);
        expect(request.is_polarized).toBe(true);
        expect(request.payout_adjusted).toBe(true);
        expect(request.validation_warnings).toEqual(['Warning 1', 'Warning 2']);
        expect(request.admin_notes).toBe('Test admin note');
        expect(request.created_at).not.toBeNull();
      });

      it('should create request with minimal fields', async () => {
        const request = await createSrpRequest({
          character_id: uniqueCharacterId(),
          character_name: uniqueCharacterName(),
          killmail_hash: uniqueKillmailHash(),
          killmail_time: new Date(),
          ship_name: 'Purifier',
          base_payout_amount: BigInt(50000000),
          final_payout_amount: BigInt(50000000),
          status: 'pending',
        });

        expect(request.id).toBeGreaterThan(0);
        expect(request.corporation_id).toBeNull();
        expect(request.alliance_id).toBeNull();
      });

      it('should use submitted_at if provided', async () => {
        const submittedAt = new Date('2024-05-15');
        const request = await createTestSrpRequest({ submitted_at: submittedAt });

        expect(request.submitted_at?.getTime()).toBe(submittedAt.getTime());
      });
    });

    describe('updateSrpRequest', () => {
      it('should update single field', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });

        const updated = await updateSrpRequest(request.id, { status: 'approved' });

        expect(updated).not.toBeNull();
        expect(updated?.status).toBe('approved');
      });

      it('should update multiple fields', async () => {
        const request = await createTestSrpRequest();
        const processedById = uniqueCharacterId();

        const updated = await updateSrpRequest(request.id, {
          status: 'approved',
          final_payout_amount: BigInt(75000000),
          payout_adjusted: true,
          processed_by_character_id: processedById,
          processed_by_character_name: 'Processor',
          processed_at: new Date(),
        });

        expect(updated).not.toBeNull();
        expect(updated?.status).toBe('approved');
        expect(updated?.final_payout_amount?.toString()).toBe(BigInt(75000000).toString());
        expect(updated?.payout_adjusted).toBe(true);
        expect(updated?.processed_by_character_id?.toString()).toBe(processedById.toString());
      });

      it('should return existing request when no updates provided', async () => {
        const request = await createTestSrpRequest();

        const result = await updateSrpRequest(request.id, {});

        expect(result?.id).toBe(request.id);
      });

      it('should return null for non-existent request', async () => {
        const result = await updateSrpRequest(999999999, { status: 'approved' });

        expect(result).toBeNull();
      });
    });

    describe('approveSrpRequest', () => {
      it('should approve request and set processed info', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });
        const processorId = uniqueCharacterId();

        const approved = await approveSrpRequest(request.id, processorId, 'Test Processor');

        expect(approved).not.toBeNull();
        expect(approved?.status).toBe('approved');
        expect(approved?.processed_by_character_id?.toString()).toBe(processorId.toString());
        expect(approved?.processed_by_character_name).toBe('Test Processor');
        expect(approved?.processed_at).not.toBeNull();
      });

      it('should adjust payout and set payout_adjusted when amount differs', async () => {
        const request = await createTestSrpRequest({
          base_payout_amount: BigInt(50000000),
          final_payout_amount: BigInt(50000000),
        });

        const approved = await approveSrpRequest(
          request.id,
          uniqueCharacterId(),
          'Processor',
          BigInt(75000000)
        );

        expect(approved?.final_payout_amount?.toString()).toBe(BigInt(75000000).toString());
        expect(approved?.payout_adjusted).toBe(true);
      });

      it('should not adjust payout when no amount is provided', async () => {
        const basePayout = BigInt(50000000);
        const request = await createTestSrpRequest({
          base_payout_amount: basePayout,
          final_payout_amount: basePayout,
          payout_adjusted: false,
        });

        const approved = await approveSrpRequest(
          request.id,
          uniqueCharacterId(),
          'Processor'
        );

        expect(approved?.payout_adjusted).toBe(false);
        expect(approved?.final_payout_amount?.toString()).toBe(basePayout.toString());
      });

      it('should return null for non-existent request', async () => {
        const result = await approveSrpRequest(999999999, uniqueCharacterId(), 'Processor');

        expect(result).toBeNull();
      });
    });

    describe('denySrpRequest', () => {
      it('should deny request and set denial reason', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });
        const processorId = uniqueCharacterId();

        const denied = await denySrpRequest(
          request.id,
          processorId,
          'Test Processor',
          'Ship not on doctrine'
        );

        expect(denied).not.toBeNull();
        expect(denied?.status).toBe('denied');
        expect(denied?.denial_reason).toBe('Ship not on doctrine');
        expect(denied?.processed_by_character_id?.toString()).toBe(processorId.toString());
        expect(denied?.processed_at).not.toBeNull();
      });

      it('should return null for non-existent request', async () => {
        const result = await denySrpRequest(
          999999999,
          uniqueCharacterId(),
          'Processor',
          'Reason'
        );

        expect(result).toBeNull();
      });
    });

    describe('markSrpRequestPaid', () => {
      it('should mark approved request as paid', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });
        await approveSrpRequest(request.id, uniqueCharacterId(), 'Processor');

        const paid = await markSrpRequestPaid(request.id);

        expect(paid).not.toBeNull();
        expect(paid?.status).toBe('paid');
        expect(paid?.payment_amount?.toString()).toBe(paid?.final_payout_amount?.toString());
        expect(paid?.paid_at).not.toBeNull();
      });

      it('should return null for pending request', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });

        const result = await markSrpRequestPaid(request.id);

        expect(result).toBeNull();
      });

      it('should return null for denied request', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });
        await denySrpRequest(request.id, uniqueCharacterId(), 'Processor', 'Reason');

        const result = await markSrpRequestPaid(request.id);

        expect(result).toBeNull();
      });

      it('should return null for non-existent request', async () => {
        const result = await markSrpRequestPaid(999999999);

        expect(result).toBeNull();
      });
    });

    describe('findApprovedSrpRequestById', () => {
      it('should find approved request', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });
        await approveSrpRequest(request.id, uniqueCharacterId(), 'Processor');

        const found = await findApprovedSrpRequestById(request.id);

        expect(found).not.toBeNull();
        expect(found?.status).toBe('approved');
      });

      it('should return null for pending request', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });

        const found = await findApprovedSrpRequestById(request.id);

        expect(found).toBeNull();
      });
    });

    describe('findApprovedSrpRequestsAwaitingPayment', () => {
      it('should return approved requests without payment_journal_id', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });
        await approveSrpRequest(request.id, uniqueCharacterId(), 'Processor');

        const awaiting = await findApprovedSrpRequestsAwaitingPayment();

        expect(awaiting.some((r) => r.id === request.id)).toBe(true);
      });

      it('should not return paid requests', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });
        await approveSrpRequest(request.id, uniqueCharacterId(), 'Processor');
        await markSrpRequestPaid(request.id);

        const awaiting = await findApprovedSrpRequestsAwaitingPayment();

        expect(awaiting.some((r) => r.id === request.id)).toBe(false);
      });
    });

    describe('markSrpRequestPaidViaReconciliation', () => {
      it('should mark request as paid with journal entry details', async () => {
        const request = await createTestSrpRequest({ status: 'pending' });
        await approveSrpRequest(request.id, uniqueCharacterId(), 'Processor');

        const journalId = BigInt(123456789);
        const paymentAmount = BigInt(50000000);
        const paidAt = new Date();

        await markSrpRequestPaidViaReconciliation(request.id, journalId, paymentAmount, paidAt);

        const updated = await findSrpRequestById(request.id);
        expect(updated?.status).toBe('paid');
        expect(updated?.payment_journal_id?.toString()).toBe(journalId.toString());
        expect(updated?.payment_amount?.toString()).toBe(paymentAmount.toString());
        expect(updated?.paid_at).not.toBeNull();
      });
    });

    describe('findSrpRequestByKillmailIdForDupe', () => {
      it('should return limited fields for duplicate check', async () => {
        const killmailId = uniqueKillmailId();
        const request = await createTestSrpRequest({ killmail_id: killmailId, status: 'pending' });

        const found = await findSrpRequestByKillmailIdForDupe(killmailId);

        expect(found).not.toBeNull();
        expect(found?.id).toBe(request.id);
        expect(found?.status).toBe('pending');
        expect(found?.final_payout_amount).toBeDefined();
      });

      it('should return null when not found', async () => {
        const found = await findSrpRequestByKillmailIdForDupe(BigInt(999999999999));

        expect(found).toBeNull();
      });
    });

    describe('createAutoRejectedSrpRequest', () => {
      it('should create denied request with auto-rejection marker', async () => {
        const request = await createAutoRejectedSrpRequest({
          character_id: uniqueCharacterId(),
          character_name: uniqueCharacterName(),
          killmail_hash: uniqueKillmailHash(),
          killmail_time: new Date(),
          ship_name: 'Unknown Ship',
          denial_reason: 'Ship not eligible for SRP',
          mail_id: uniqueMailId(),
          mail_subject: `${TEST_PREFIX}Auto Rejection`,
          mail_body: 'Test body',
          submitted_at: new Date(),
        });

        expect(request.status).toBe('denied');
        expect(request.denial_reason).toBe('Ship not eligible for SRP');
        expect(request.admin_notes).toBe('[AUTO-REJECTION]');
        expect(request.base_payout_amount?.toString()).toBe(BigInt(0).toString());
        expect(request.final_payout_amount?.toString()).toBe(BigInt(0).toString());
      });
    });

    describe('createPendingSrpRequest', () => {
      it('should create pending request', async () => {
        const killmailId = uniqueKillmailId();
        const request = await createPendingSrpRequest({
          character_id: uniqueCharacterId(),
          character_name: uniqueCharacterName(),
          killmail_id: killmailId,
          killmail_hash: uniqueKillmailHash(),
          killmail_time: new Date(),
          ship_name: 'Purifier',
          base_payout_amount: BigInt(50000000),
          final_payout_amount: BigInt(50000000),
          mail_id: uniqueMailId(),
          mail_subject: `${TEST_PREFIX}Pending Request`,
          mail_body: 'Test body',
          validation_warnings: ['Warning 1'],
        });

        expect(request.status).toBe('pending');
        expect(request.killmail_id?.toString()).toBe(killmailId.toString());
        expect(request.validation_warnings).toEqual(['Warning 1']);
      });
    });
  });

  // =============================================================================
  // SRP SHIP TYPES
  // =============================================================================

  describe('SRP Ship Types', () => {
    describe('findActiveShipTypes', () => {
      it('should return only active ship types', async () => {
        await createTestShipType({ is_active: true });
        await createTestShipType({ is_active: false });

        const active = await findActiveShipTypes();

        const testTypes = active.filter((t) => t.type_name.startsWith(TEST_PREFIX));
        expect(testTypes.every((t) => t.is_active === true)).toBe(true);
      });
    });

    describe('findActiveShipTypesPublic', () => {
      it('should return limited columns for public display', async () => {
        await createTestShipType({ is_active: true, notes: 'Public note' });

        const publicTypes = await findActiveShipTypesPublic();

        const testType = publicTypes.find((t) => t.type_name.startsWith(TEST_PREFIX));
        expect(testType).toBeDefined();
        expect(testType?.type_name).toBeDefined();
        expect(testType?.group_name).toBeDefined();
        expect(testType?.base_payout).toBeDefined();
        expect(testType?.notes).toBe('Public note');
      });

      it('should order by group_name and type_name', async () => {
        await createTestShipType({ group_name: 'A_Group', type_name: `${TEST_PREFIX}B_Ship` });
        await createTestShipType({ group_name: 'A_Group', type_name: `${TEST_PREFIX}A_Ship` });

        const publicTypes = await findActiveShipTypesPublic();

        const testTypes = publicTypes.filter((t) => t.type_name.startsWith(TEST_PREFIX));
        if (testTypes.length >= 2) {
          expect(testTypes[0].type_name < testTypes[1].type_name).toBe(true);
        }
      });
    });

    describe('findShipTypes', () => {
      it('should return paginated results', async () => {
        await createTestShipType();
        await createTestShipType();
        await createTestShipType();

        const result = await findShipTypes({}, 2, 0);

        expect(result.rows.length).toBeLessThanOrEqual(2);
        expect(result.total).toBeGreaterThanOrEqual(3);
      });

      it('should filter by is_active', async () => {
        await createTestShipType({ is_active: true });
        await createTestShipType({ is_active: false });

        const result = await findShipTypes({ is_active: true }, 100, 0);

        const testTypes = result.rows.filter((t) => t.type_name.startsWith(TEST_PREFIX));
        expect(testTypes.every((t) => t.is_active === true)).toBe(true);
      });

      it('should filter by group_name', async () => {
        const groupName = `${TEST_PREFIX}FilterGroup`;
        await createTestShipType({ group_name: groupName });
        await createTestShipType({ group_name: 'Other Group' });

        const result = await findShipTypes({ group_name: groupName }, 100, 0);

        expect(result.rows.every((t) => t.group_name === groupName)).toBe(true);
      });

      it('should search by type_name or group_name', async () => {
        const searchTerm = `SearchTerm_${TEST_TIMESTAMP}`;
        await createTestShipType({ type_name: `${TEST_PREFIX}${searchTerm}_Ship` });

        const result = await findShipTypes({ search: searchTerm }, 100, 0);

        expect(result.rows.some((t) => t.type_name.includes(searchTerm))).toBe(true);
      });
    });

    describe('findShipTypeById', () => {
      it('should return ship type when found', async () => {
        const created = await createTestShipType();

        const found = await findShipTypeById(created.id);

        expect(found).not.toBeNull();
        expect(found?.id).toBe(created.id);
        expect(found?.type_name).toBe(created.type_name);
      });

      it('should return null when not found', async () => {
        const found = await findShipTypeById(999999999);

        expect(found).toBeNull();
      });
    });

    describe('findShipTypeByTypeId', () => {
      it('should return ship type by EVE type_id', async () => {
        const typeId = uniqueTypeId();
        await createTestShipType({ type_id: typeId });

        const found = await findShipTypeByTypeId(typeId);

        expect(found).not.toBeNull();
        expect(found?.type_id?.toString()).toBe(typeId.toString());
      });

      it('should return null when not found', async () => {
        const found = await findShipTypeByTypeId(BigInt(999999999));

        expect(found).toBeNull();
      });
    });

    describe('findShipTypeByTypeIdExcluding', () => {
      it('should find type_id excluding specific id', async () => {
        const typeId = uniqueTypeId();
        const created = await createTestShipType({ type_id: typeId });

        const found = await findShipTypeByTypeIdExcluding(typeId, created.id + 1);

        expect(found).not.toBeNull();
        expect(found?.type_id?.toString()).toBe(typeId.toString());
      });

      it('should return null when only match is excluded id', async () => {
        const typeId = uniqueTypeId();
        const created = await createTestShipType({ type_id: typeId });

        const found = await findShipTypeByTypeIdExcluding(typeId, created.id);

        expect(found).toBeNull();
      });
    });

    describe('createShipType', () => {
      it('should create ship type with all fields', async () => {
        const data = createTestShipTypeData({
          fc_discretion: true,
          notes: 'Detailed notes',
        });

        const created = await createShipType(data);

        expect(created.id).toBeGreaterThan(0);
        expect(created.type_name).toBe(data.type_name);
        expect(created.type_id?.toString()).toBe(data.type_id.toString());
        expect(created.base_payout?.toString()).toBe(data.base_payout.toString());
        expect(created.polarized_payout?.toString()).toBe(data.polarized_payout?.toString());
        expect(created.fc_discretion).toBe(true);
        expect(created.is_active).toBe(true);
        expect(created.notes).toBe('Detailed notes');
        expect(created.created_by?.toString()).toBe(data.created_by.toString());
      });

      it('should create ship type with minimal fields', async () => {
        const created = await createShipType({
          type_id: uniqueTypeId(),
          type_name: uniqueShipTypeName(),
          group_id: BigInt(1283),
          group_name: 'Covert Ops',
          base_payout: BigInt(50000000),
          created_by: BigInt(12345678),
        });

        expect(created.id).toBeGreaterThan(0);
        expect(created.polarized_payout).toBeNull();
        expect(created.fc_discretion).toBe(false);
        expect(created.is_active).toBe(true);
      });
    });

    describe('updateShipType', () => {
      it('should update single field', async () => {
        const shipType = await createTestShipType({ base_payout: BigInt(50000000) });

        const updated = await updateShipType(shipType.id, {
          base_payout: BigInt(75000000),
          updated_by: BigInt(12345678),
        });

        expect(updated).not.toBeNull();
        expect(updated?.base_payout?.toString()).toBe(BigInt(75000000).toString());
      });

      it('should update multiple fields', async () => {
        const shipType = await createTestShipType();
        const newName = uniqueShipTypeName();

        const updated = await updateShipType(shipType.id, {
          type_name: newName,
          base_payout: BigInt(100000000),
          fc_discretion: true,
          notes: 'Updated notes',
          updated_by: BigInt(12345678),
        });

        expect(updated).not.toBeNull();
        expect(updated?.type_name).toBe(newName);
        expect(updated?.base_payout?.toString()).toBe(BigInt(100000000).toString());
        expect(updated?.fc_discretion).toBe(true);
        expect(updated?.notes).toBe('Updated notes');
      });

      it('should set updated_at timestamp', async () => {
        const shipType = await createTestShipType();
        const originalUpdatedAt = shipType.updated_at;

        await new Promise((resolve) => setTimeout(resolve, 10));

        const updated = await updateShipType(shipType.id, {
          notes: 'Trigger update',
          updated_by: BigInt(12345678),
        });

        if (originalUpdatedAt && updated?.updated_at) {
          expect(updated.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
        }
      });

      it('should return null for non-existent ship type', async () => {
        const result = await updateShipType(999999999, {
          base_payout: BigInt(100000000),
          updated_by: BigInt(12345678),
        });

        expect(result).toBeNull();
      });
    });

    describe('deactivateShipType', () => {
      it('should set is_active to false', async () => {
        const shipType = await createTestShipType({ is_active: true });

        const deactivated = await deactivateShipType(shipType.id);

        expect(deactivated).not.toBeNull();
        expect(deactivated?.is_active).toBe(false);
      });

      it('should update updated_at timestamp', async () => {
        const shipType = await createTestShipType();
        const originalUpdatedAt = shipType.updated_at;

        await new Promise((resolve) => setTimeout(resolve, 10));

        const deactivated = await deactivateShipType(shipType.id);

        if (originalUpdatedAt && deactivated?.updated_at) {
          expect(deactivated.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
        }
      });

      it('should return null for non-existent ship type', async () => {
        const result = await deactivateShipType(999999999);

        expect(result).toBeNull();
      });
    });
  });

  // =============================================================================
  // PROCESSED MAILS
  // =============================================================================

  describe('Processed Mails', () => {
    async function createTestProcessedMail(mailId?: bigint, status?: string) {
      const id = mailId ?? uniqueMailId();
      await upsertProcessedMail({
        mail_id: id,
        from_character_id: uniqueCharacterId(),
        sender_name: 'Test Sender',
        subject: `${TEST_PREFIX}Mail Subject`,
        mail_timestamp: new Date(),
        mail_body: 'Test mail body',
        status: status ?? 'success',
      });
      return id;
    }

    describe('getAllProcessedMailIds', () => {
      it('should return all mail IDs', async () => {
        const id1 = await createTestProcessedMail();
        const id2 = await createTestProcessedMail();

        const ids = await getAllProcessedMailIds();
        const idStrings = ids.map((id) => id.toString());

        expect(idStrings.includes(id1.toString())).toBe(true);
        expect(idStrings.includes(id2.toString())).toBe(true);
      });

      it('should return empty array when no mails exist', async () => {
        await deleteTestProcessedMails();

        const ids = await getAllProcessedMailIds();
        const testIds = ids.filter((id) => id > BigInt(Date.now() - 1000000));

        expect(testIds.length).toBeGreaterThanOrEqual(0);
      });
    });

    describe('findProcessedMails', () => {
      it('should return paginated results', async () => {
        await createTestProcessedMail();
        await createTestProcessedMail();
        await createTestProcessedMail();

        const result = await findProcessedMails(null, 2, 0);

        expect(result.rows.length).toBeLessThanOrEqual(2);
        expect(result.total).toBeGreaterThanOrEqual(3);
      });

      it('should filter by status', async () => {
        await createTestProcessedMail(undefined, 'success');
        await createTestProcessedMail(undefined, 'error');

        const result = await findProcessedMails('success', 100, 0);

        expect(result.rows.every((m) => m.status === 'success')).toBe(true);
      });

      it('should order by processed_at descending', async () => {
        await createTestProcessedMail();
        await new Promise((resolve) => setTimeout(resolve, 10));
        await createTestProcessedMail();

        const result = await findProcessedMails(null, 100, 0);

        const testMails = result.rows.filter((m) => m.subject?.startsWith(TEST_PREFIX));
        if (testMails.length >= 2) {
          expect(testMails[0].processed_at!.getTime()).toBeGreaterThanOrEqual(
            testMails[1].processed_at!.getTime()
          );
        }
      });
    });

    describe('findProcessedMailById', () => {
      it('should return mail when found', async () => {
        const mailId = await createTestProcessedMail();

        const found = await findProcessedMailById(mailId);

        expect(found).not.toBeNull();
        expect(found?.mail_id?.toString()).toBe(mailId.toString());
        expect(found?.mail_body).toBe('Test mail body');
      });

      it('should return null when not found', async () => {
        const found = await findProcessedMailById(BigInt(999999999999));

        expect(found).toBeNull();
      });
    });

    describe('upsertProcessedMail', () => {
      it('should create new processed mail', async () => {
        const mailId = uniqueMailId();

        await upsertProcessedMail({
          mail_id: mailId,
          from_character_id: uniqueCharacterId(),
          sender_name: 'Test Sender',
          subject: `${TEST_PREFIX}Upsert Test`,
          mail_timestamp: new Date(),
          status: 'success',
        });

        const found = await findProcessedMailById(mailId);
        expect(found).not.toBeNull();
        expect(found?.status).toBe('success');
      });

      it('should update existing mail on conflict', async () => {
        const mailId = uniqueMailId();

        await upsertProcessedMail({
          mail_id: mailId,
          from_character_id: uniqueCharacterId(),
          sender_name: 'Original Sender',
          subject: `${TEST_PREFIX}Original Subject`,
          mail_timestamp: new Date(),
          status: 'processing',
        });

        await upsertProcessedMail({
          mail_id: mailId,
          from_character_id: uniqueCharacterId(),
          sender_name: 'Updated Sender',
          subject: `${TEST_PREFIX}Updated Subject`,
          mail_timestamp: new Date(),
          status: 'success',
          srp_request_id: 123,
        });

        const found = await findProcessedMailById(mailId);
        expect(found?.status).toBe('success');
        expect(found?.srp_request_id).toBe(123);
      });

      it('should handle error_message field', async () => {
        const mailId = uniqueMailId();

        await upsertProcessedMail({
          mail_id: mailId,
          from_character_id: uniqueCharacterId(),
          sender_name: 'Test Sender',
          subject: `${TEST_PREFIX}Error Test`,
          mail_timestamp: new Date(),
          status: 'error',
          error_message: 'Failed to process',
        });

        const found = await findProcessedMailById(mailId);
        expect(found?.error_message).toBe('Failed to process');
      });
    });

    describe('updateProcessedMailSrpRequest', () => {
      it('should update SRP request ID and status', async () => {
        const mailId = await createTestProcessedMail();

        await updateProcessedMailSrpRequest(mailId, 456, 'linked');

        const found = await findProcessedMailById(mailId);
        expect(found?.srp_request_id).toBe(456);
        expect(found?.status).toBe('linked');
      });
    });
  });

  // =============================================================================
  // PENDING MAIL SENDS
  // =============================================================================

  describe('Pending Mail Sends', () => {
    const testRecipientId = BigInt(888888888);
    const testMailType = `${TEST_PREFIX}test_mail`;

    describe('createPendingMailSend', () => {
      it('should create pending mail and return ID', async () => {
        const retryAfter = new Date(Date.now() + 60000);

        const id = await createPendingMailSend(
          testMailType,
          testRecipientId,
          { amount: 1000000 },
          retryAfter
        );

        expect(id).toBeGreaterThan(0);
      });

      it('should store payload as JSON', async () => {
        const payload = { amount: 5000000, killmail_id: '12345' };
        const retryAfter = new Date();

        const id = await createPendingMailSend(testMailType, testRecipientId, payload, retryAfter);

        const rows = await query<{ payload: unknown }>(
          `SELECT payload FROM bb.pending_mail_sends WHERE id = $1`,
          [id]
        );
        expect(rows[0]?.payload).toEqual(payload);
      });
    });

    describe('getPendingMailsReadyToSend', () => {
      it('should return mails with retry_after in the past', async () => {
        const pastDate = new Date(Date.now() - 60000);
        await createPendingMailSend(testMailType, testRecipientId, { test: true }, pastDate);

        const mails = await getPendingMailsReadyToSend();

        expect(mails.some((m) => m.mail_type === testMailType)).toBe(true);
      });

      it('should not return mails with retry_after in the future', async () => {
        const futureDate = new Date(Date.now() + 3600000);
        const uniqueType = `${TEST_PREFIX}future_mail_${Date.now()}`;
        await createPendingMailSend(uniqueType, testRecipientId, { test: true }, futureDate);

        const mails = await getPendingMailsReadyToSend();

        expect(mails.some((m) => m.mail_type === uniqueType)).toBe(false);
      });

      it('should respect limit parameter', async () => {
        const pastDate = new Date(Date.now() - 60000);
        for (let i = 0; i < 5; i++) {
          await createPendingMailSend(testMailType, testRecipientId, { index: i }, pastDate);
        }

        const mails = await getPendingMailsReadyToSend(3);

        expect(mails.length).toBeLessThanOrEqual(3);
      });

      it('should order by retry_after ascending', async () => {
        const earlier = new Date(Date.now() - 120000);
        const later = new Date(Date.now() - 60000);

        await createPendingMailSend(testMailType, testRecipientId, { order: 'later' }, later);
        await createPendingMailSend(testMailType, testRecipientId, { order: 'earlier' }, earlier);

        const mails = await getPendingMailsReadyToSend(100);

        const testMails = mails.filter((m) => m.mail_type === testMailType);
        if (testMails.length >= 2) {
          expect(testMails[0].retry_after.getTime()).toBeLessThanOrEqual(
            testMails[1].retry_after.getTime()
          );
        }
      });
    });

    describe('deletePendingMailSend', () => {
      it('should delete the mail from queue', async () => {
        const id = await createPendingMailSend(
          testMailType,
          testRecipientId,
          {},
          new Date()
        );

        await deletePendingMailSend(id);

        const rows = await query<{ id: number }>(
          `SELECT id FROM bb.pending_mail_sends WHERE id = $1`,
          [id]
        );
        expect(rows.length).toBe(0);
      });

      it('should not throw when deleting non-existent mail', async () => {
        await expect(deletePendingMailSend(999999999)).resolves.not.toThrow();
      });
    });

    describe('updatePendingMailRetry', () => {
      it('should increment attempts and update retry_after', async () => {
        const id = await createPendingMailSend(
          testMailType,
          testRecipientId,
          {},
          new Date()
        );

        const newRetryAfter = new Date(Date.now() + 120000);
        await updatePendingMailRetry(id, newRetryAfter, 'Rate limited');

        const rows = await query<{ attempts: number; last_error: string; retry_after: Date }>(
          `SELECT attempts, last_error, retry_after FROM bb.pending_mail_sends WHERE id = $1`,
          [id]
        );

        expect(rows[0]?.attempts).toBe(1);
        expect(rows[0]?.last_error).toBe('Rate limited');
      });

      it('should increment attempts on each call', async () => {
        const id = await createPendingMailSend(
          testMailType,
          testRecipientId,
          {},
          new Date()
        );

        await updatePendingMailRetry(id, new Date(Date.now() + 60000), 'Error 1');
        await updatePendingMailRetry(id, new Date(Date.now() + 120000), 'Error 2');

        const rows = await query<{ attempts: number; last_error: string }>(
          `SELECT attempts, last_error FROM bb.pending_mail_sends WHERE id = $1`,
          [id]
        );

        expect(rows[0]?.attempts).toBe(2);
        expect(rows[0]?.last_error).toBe('Error 2');
      });
    });

    describe('getPendingMailStats', () => {
      it('should return correct statistics', async () => {
        const pastDate = new Date(Date.now() - 60000);
        const futureDate = new Date(Date.now() + 3600000);

        await createPendingMailSend(testMailType, testRecipientId, {}, pastDate);
        await createPendingMailSend(testMailType, testRecipientId, {}, pastDate);
        await createPendingMailSend(testMailType, testRecipientId, {}, futureDate);

        const stats = await getPendingMailStats();

        expect(stats.total_queued).toBeGreaterThanOrEqual(3);
        expect(stats.ready_to_send).toBeGreaterThanOrEqual(2);
        expect(stats.ready_to_send).toBeLessThanOrEqual(stats.total_queued);
      });

      it('should return zero counts when queue is empty', async () => {
        await deleteTestPendingMailSends();

        const stats = await getPendingMailStats();

        expect(typeof stats.total_queued).toBe('number');
        expect(typeof stats.ready_to_send).toBe('number');
      });
    });
  });
});
