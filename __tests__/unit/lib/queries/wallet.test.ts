import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { queryRaw, query } from '@/lib/db';
import {
  findLastJournalEntryId,
  insertJournalEntries,
  findMatchingJournalEntry,
  findJournalEntries,
  countJournalEntries,
  findJournalEntriesForDisplay,
  WalletJournalInsert,
} from '@/lib/queries/wallet';

const TEST_DIVISION = 9999;
const TEST_PREFIX = 'WALLET_TEST_';
const TEST_TIMESTAMP = Date.now();

function createTestEntry(overrides: Partial<WalletJournalInsert> = {}): WalletJournalInsert {
  const uniqueId = BigInt(Date.now() * 1000 + Math.floor(Math.random() * 1000));
  return {
    id: uniqueId,
    division: TEST_DIVISION,
    amount: 1000000.5,
    balance: 5000000.25,
    context_id: null,
    context_id_type: null,
    context_id_name: null,
    date: new Date(),
    description: `${TEST_PREFIX}${TEST_TIMESTAMP}_Entry`,
    first_party_id: BigInt(98000001),
    first_party_name: 'Test Corporation',
    reason: null,
    ref_type: 'player_donation',
    second_party_id: BigInt(2112625428),
    second_party_name: 'Test Character',
    tax: null,
    tax_receiver_id: null,
    tax_receiver_name: null,
    ...overrides,
  };
}

async function cleanupTestEntries(): Promise<void> {
  await queryRaw(`DELETE FROM bb.wallet_journal WHERE division = $1`, [TEST_DIVISION]);
}

async function getTestEntryCount(): Promise<number> {
  const rows = await query<{ count: string }>(
    `SELECT COUNT(*)::text as count FROM bb.wallet_journal WHERE division = $1`,
    [TEST_DIVISION]
  );
  return parseInt(rows[0]?.count ?? '0', 10);
}

describe('Wallet Journal Queries', () => {
  beforeAll(async () => {
    await cleanupTestEntries();
  });

  afterAll(async () => {
    await cleanupTestEntries();
  });

  afterEach(async () => {
    await cleanupTestEntries();
  });

  describe('findLastJournalEntryId', () => {
    it('should return null when no entries exist for division', async () => {
      const result = await findLastJournalEntryId(TEST_DIVISION);
      expect(result).toBeNull();
    });

    it('should return the highest ID for the division', async () => {
      const entry1 = createTestEntry({ id: BigInt(1000001) });
      const entry2 = createTestEntry({ id: BigInt(1000003) });
      const entry3 = createTestEntry({ id: BigInt(1000002) });

      await insertJournalEntries([entry1, entry2, entry3]);

      const result = await findLastJournalEntryId(TEST_DIVISION);
      expect(result?.toString()).toBe('1000003');
    });

    it('should only return entries for the specified division', async () => {
      const entry1 = createTestEntry({ id: BigInt(2000001), division: TEST_DIVISION });
      const entry2 = createTestEntry({ id: BigInt(2000005), division: TEST_DIVISION + 1 });

      await insertJournalEntries([entry1, entry2]);

      const result = await findLastJournalEntryId(TEST_DIVISION);
      expect(result?.toString()).toBe('2000001');

      await queryRaw(`DELETE FROM bb.wallet_journal WHERE division = $1`, [TEST_DIVISION + 1]);
    });
  });

  describe('insertJournalEntries', () => {
    it('should return 0 when entries array is empty', async () => {
      const result = await insertJournalEntries([]);
      expect(result).toBe(0);
    });

    it('should insert a single entry and return 1', async () => {
      const entry = createTestEntry();

      const result = await insertJournalEntries([entry]);

      expect(result).toBe(1);
      const count = await getTestEntryCount();
      expect(count).toBe(1);
    });

    it('should insert multiple entries and return correct count', async () => {
      const entries = [
        createTestEntry({ id: BigInt(3000001) }),
        createTestEntry({ id: BigInt(3000002) }),
        createTestEntry({ id: BigInt(3000003) }),
      ];

      const result = await insertJournalEntries(entries);

      expect(result).toBe(3);
      const count = await getTestEntryCount();
      expect(count).toBe(3);
    });

    it('should skip duplicates on conflict (composite key: id, division)', async () => {
      const entry = createTestEntry({ id: BigInt(4000001) });

      await insertJournalEntries([entry]);

      const modifiedEntry = { ...entry, amount: 9999999 };
      const result = await insertJournalEntries([modifiedEntry]);

      expect(result).toBe(0);
      const count = await getTestEntryCount();
      expect(count).toBe(1);
    });

    it('should allow same ID in different divisions', async () => {
      const otherDivision = TEST_DIVISION + 1;
      await queryRaw(`DELETE FROM bb.wallet_journal WHERE division = $1`, [otherDivision]);

      const sharedId = BigInt(5000001);
      const entry1 = createTestEntry({ id: sharedId, division: TEST_DIVISION });
      const entry2 = createTestEntry({ id: sharedId, division: otherDivision });

      await insertJournalEntries([entry1, entry2]);

      const count1 = await getTestEntryCount();
      expect(count1).toBe(1);

      const rows = await query<{ count: string }>(
        `SELECT COUNT(*)::text as count FROM bb.wallet_journal WHERE division = $1`,
        [otherDivision]
      );
      expect(parseInt(rows[0]?.count ?? '0', 10)).toBe(1);

      await queryRaw(`DELETE FROM bb.wallet_journal WHERE division = $1`, [otherDivision]);
    });

    it('should handle entries with null optional fields', async () => {
      const entry = createTestEntry({
        context_id: null,
        context_id_type: null,
        context_id_name: null,
        first_party_id: null,
        first_party_name: null,
        reason: null,
        tax: null,
        tax_receiver_id: null,
        tax_receiver_name: null,
      });

      const result = await insertJournalEntries([entry]);
      expect(result).toBe(1);
    });

    it('should handle entries with all fields populated', async () => {
      const entry = createTestEntry({
        context_id: BigInt(123456789),
        context_id_type: 'character_id',
        context_id_name: 'Context Name',
        reason: 'Test reason',
        tax: 100.5,
        tax_receiver_id: BigInt(98000002),
        tax_receiver_name: 'Tax Receiver Corp',
      });

      const result = await insertJournalEntries([entry]);
      expect(result).toBe(1);
    });
  });

  describe('findMatchingJournalEntry', () => {
    it('should return null when no matching entry exists', async () => {
      const result = await findMatchingJournalEntry(12345, BigInt(67890), BigInt(2112625428));
      expect(result).toBeNull();
    });

    it('should find entry matching SRP ID in reason field', async () => {
      const srpId = 99001;
      const characterId = BigInt(2112625428);
      const entry = createTestEntry({
        id: BigInt(6000001),
        ref_type: 'corporation_account_withdrawal',
        reason: srpId.toString(),
        second_party_id: characterId,
      });

      await insertJournalEntries([entry]);

      const result = await findMatchingJournalEntry(srpId, null, characterId);

      expect(result).not.toBeNull();
      expect(result?.reason).toBe(srpId.toString());
      expect(result?.second_party_id?.toString()).toBe(characterId.toString());
    });

    it('should find entry matching killmail ID in reason field', async () => {
      const srpId = 99002;
      const killmailId = BigInt(1234567890);
      const characterId = BigInt(2112625428);
      const entry = createTestEntry({
        id: BigInt(6000002),
        ref_type: 'corporation_account_withdrawal',
        reason: killmailId.toString(),
        second_party_id: characterId,
      });

      await insertJournalEntries([entry]);

      const result = await findMatchingJournalEntry(srpId, killmailId, characterId);

      expect(result).not.toBeNull();
      expect(result?.reason).toBe(killmailId.toString());
    });

    it('should not match entry with different ref_type', async () => {
      const srpId = 99003;
      const characterId = BigInt(2112625428);
      const entry = createTestEntry({
        id: BigInt(6000003),
        ref_type: 'player_donation',
        reason: srpId.toString(),
        second_party_id: characterId,
      });

      await insertJournalEntries([entry]);

      const result = await findMatchingJournalEntry(srpId, null, characterId);
      expect(result).toBeNull();
    });

    it('should not match entry with different character ID', async () => {
      const srpId = 99004;
      const entry = createTestEntry({
        id: BigInt(6000004),
        ref_type: 'corporation_account_withdrawal',
        reason: srpId.toString(),
        second_party_id: BigInt(9999999999),
      });

      await insertJournalEntries([entry]);

      const result = await findMatchingJournalEntry(srpId, null, BigInt(2112625428));
      expect(result).toBeNull();
    });

    it('should return the most recent entry when multiple match', async () => {
      const srpId = 99005;
      const characterId = BigInt(2112625428);
      const olderDate = new Date('2024-01-01');
      const newerDate = new Date('2024-06-01');

      const olderEntry = createTestEntry({
        id: BigInt(6000005),
        ref_type: 'corporation_account_withdrawal',
        reason: srpId.toString(),
        second_party_id: characterId,
        date: olderDate,
        amount: 1000000,
      });

      const newerEntry = createTestEntry({
        id: BigInt(6000006),
        ref_type: 'corporation_account_withdrawal',
        reason: srpId.toString(),
        second_party_id: characterId,
        date: newerDate,
        amount: 2000000,
      });

      await insertJournalEntries([olderEntry, newerEntry]);

      const result = await findMatchingJournalEntry(srpId, null, characterId);

      expect(result).not.toBeNull();
      expect(result?.id?.toString()).toBe('6000006');
    });
  });

  describe('findJournalEntries', () => {
    it('should return empty array when no entries exist', async () => {
      const result = await findJournalEntries({
        division: TEST_DIVISION,
        limit: 10,
        offset: 0,
      });

      expect(result).toEqual([]);
    });

    it('should return entries for the specified division', async () => {
      const entries = [
        createTestEntry({ id: BigInt(7000001), description: 'Entry 1' }),
        createTestEntry({ id: BigInt(7000002), description: 'Entry 2' }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntries({
        division: TEST_DIVISION,
        limit: 10,
        offset: 0,
      });

      expect(result.length).toBe(2);
    });

    it('should filter by ref_type when provided', async () => {
      const entries = [
        createTestEntry({ id: BigInt(7000003), ref_type: 'player_donation' }),
        createTestEntry({ id: BigInt(7000004), ref_type: 'corporation_account_withdrawal' }),
        createTestEntry({ id: BigInt(7000005), ref_type: 'player_donation' }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntries({
        division: TEST_DIVISION,
        refType: 'player_donation',
        limit: 10,
        offset: 0,
      });

      expect(result.length).toBe(2);
      expect(result.every((e) => e.ref_type === 'player_donation')).toBe(true);
    });

    it('should respect limit parameter', async () => {
      const entries = [
        createTestEntry({ id: BigInt(7000006) }),
        createTestEntry({ id: BigInt(7000007) }),
        createTestEntry({ id: BigInt(7000008) }),
        createTestEntry({ id: BigInt(7000009) }),
        createTestEntry({ id: BigInt(7000010) }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntries({
        division: TEST_DIVISION,
        limit: 3,
        offset: 0,
      });

      expect(result.length).toBe(3);
    });

    it('should respect offset parameter', async () => {
      const entries = [
        createTestEntry({ id: BigInt(7000011), date: new Date('2024-01-01') }),
        createTestEntry({ id: BigInt(7000012), date: new Date('2024-02-01') }),
        createTestEntry({ id: BigInt(7000013), date: new Date('2024-03-01') }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntries({
        division: TEST_DIVISION,
        limit: 10,
        offset: 1,
      });

      expect(result.length).toBe(2);
    });

    it('should order by date descending', async () => {
      const entries = [
        createTestEntry({ id: BigInt(7000014), date: new Date('2024-01-15') }),
        createTestEntry({ id: BigInt(7000015), date: new Date('2024-03-15') }),
        createTestEntry({ id: BigInt(7000016), date: new Date('2024-02-15') }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntries({
        division: TEST_DIVISION,
        limit: 10,
        offset: 0,
      });

      expect(result[0].date.getTime()).toBeGreaterThan(result[1].date.getTime());
      expect(result[1].date.getTime()).toBeGreaterThan(result[2].date.getTime());
    });

    it('should handle null refType filter', async () => {
      const entries = [
        createTestEntry({ id: BigInt(7000017), ref_type: 'player_donation' }),
        createTestEntry({ id: BigInt(7000018), ref_type: 'corporation_account_withdrawal' }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntries({
        division: TEST_DIVISION,
        refType: null,
        limit: 10,
        offset: 0,
      });

      expect(result.length).toBe(2);
    });
  });

  describe('countJournalEntries', () => {
    it('should return 0 when no entries exist', async () => {
      const result = await countJournalEntries(TEST_DIVISION);
      expect(result).toBe(0);
    });

    it('should return correct count for division', async () => {
      const entries = [
        createTestEntry({ id: BigInt(8000001) }),
        createTestEntry({ id: BigInt(8000002) }),
        createTestEntry({ id: BigInt(8000003) }),
      ];

      await insertJournalEntries(entries);

      const result = await countJournalEntries(TEST_DIVISION);
      expect(result).toBe(3);
    });

    it('should filter count by ref_type when provided', async () => {
      const entries = [
        createTestEntry({ id: BigInt(8000004), ref_type: 'player_donation' }),
        createTestEntry({ id: BigInt(8000005), ref_type: 'corporation_account_withdrawal' }),
        createTestEntry({ id: BigInt(8000006), ref_type: 'player_donation' }),
        createTestEntry({ id: BigInt(8000007), ref_type: 'player_donation' }),
      ];

      await insertJournalEntries(entries);

      const result = await countJournalEntries(TEST_DIVISION, 'player_donation');
      expect(result).toBe(3);
    });

    it('should return 0 for non-existent ref_type', async () => {
      const entries = [createTestEntry({ id: BigInt(8000008), ref_type: 'player_donation' })];

      await insertJournalEntries(entries);

      const result = await countJournalEntries(TEST_DIVISION, 'non_existent_type');
      expect(result).toBe(0);
    });

    it('should handle null ref_type filter', async () => {
      const entries = [
        createTestEntry({ id: BigInt(8000009) }),
        createTestEntry({ id: BigInt(8000010) }),
      ];

      await insertJournalEntries(entries);

      const result = await countJournalEntries(TEST_DIVISION, null);
      expect(result).toBe(2);
    });
  });

  describe('findJournalEntriesForDisplay', () => {
    it('should return empty entries and zero total when no entries exist', async () => {
      const result = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        limit: 10,
        offset: 0,
      });

      expect(result.entries).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should return entries with bigint fields as strings', async () => {
      const entry = createTestEntry({
        id: BigInt(9000001),
        first_party_id: BigInt(98000001),
        second_party_id: BigInt(2112625428),
        context_id: BigInt(1234567890),
        tax_receiver_id: BigInt(98000002),
      });

      await insertJournalEntries([entry]);

      const result = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        limit: 10,
        offset: 0,
      });

      expect(result.entries.length).toBe(1);
      expect(typeof result.entries[0].id).toBe('string');
      expect(result.entries[0].id).toBe('9000001');
      expect(typeof result.entries[0].first_party_id).toBe('string');
      expect(typeof result.entries[0].second_party_id).toBe('string');
    });

    it('should return correct total count alongside paginated entries', async () => {
      const entries = [
        createTestEntry({ id: BigInt(9000002) }),
        createTestEntry({ id: BigInt(9000003) }),
        createTestEntry({ id: BigInt(9000004) }),
        createTestEntry({ id: BigInt(9000005) }),
        createTestEntry({ id: BigInt(9000006) }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        limit: 2,
        offset: 0,
      });

      expect(result.entries.length).toBe(2);
      expect(result.total).toBe(5);
    });

    it('should filter by ref_type when provided', async () => {
      const entries = [
        createTestEntry({ id: BigInt(9000007), ref_type: 'player_donation' }),
        createTestEntry({ id: BigInt(9000008), ref_type: 'corporation_account_withdrawal' }),
        createTestEntry({ id: BigInt(9000009), ref_type: 'player_donation' }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        refType: 'player_donation',
        limit: 10,
        offset: 0,
      });

      expect(result.entries.length).toBe(2);
      expect(result.total).toBe(2);
      expect(result.entries.every((e) => e.ref_type === 'player_donation')).toBe(true);
    });

    it('should handle pagination with offset', async () => {
      const entries = [
        createTestEntry({ id: BigInt(9000010), date: new Date('2024-01-01') }),
        createTestEntry({ id: BigInt(9000011), date: new Date('2024-02-01') }),
        createTestEntry({ id: BigInt(9000012), date: new Date('2024-03-01') }),
        createTestEntry({ id: BigInt(9000013), date: new Date('2024-04-01') }),
      ];

      await insertJournalEntries(entries);

      const page1 = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        limit: 2,
        offset: 0,
      });

      const page2 = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        limit: 2,
        offset: 2,
      });

      expect(page1.entries.length).toBe(2);
      expect(page2.entries.length).toBe(2);
      expect(page1.total).toBe(4);
      expect(page2.total).toBe(4);

      const page1Ids = page1.entries.map((e) => e.id);
      const page2Ids = page2.entries.map((e) => e.id);
      expect(page1Ids.some((id) => page2Ids.includes(id))).toBe(false);
    });

    it('should order by date descending', async () => {
      const entries = [
        createTestEntry({ id: BigInt(9000014), date: new Date('2024-01-15') }),
        createTestEntry({ id: BigInt(9000015), date: new Date('2024-03-15') }),
        createTestEntry({ id: BigInt(9000016), date: new Date('2024-02-15') }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        limit: 10,
        offset: 0,
      });

      expect(result.entries[0].date.getTime()).toBeGreaterThan(result.entries[1].date.getTime());
      expect(result.entries[1].date.getTime()).toBeGreaterThan(result.entries[2].date.getTime());
    });

    it('should handle null optional fields', async () => {
      const entry = createTestEntry({
        id: BigInt(9000017),
        context_id: null,
        first_party_id: null,
        reason: null,
        tax: null,
        tax_receiver_id: null,
      });

      await insertJournalEntries([entry]);

      const result = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        limit: 10,
        offset: 0,
      });

      expect(result.entries.length).toBe(1);
      expect(result.entries[0].context_id).toBeNull();
      expect(result.entries[0].first_party_id).toBeNull();
      expect(result.entries[0].reason).toBeNull();
      expect(result.entries[0].tax).toBeNull();
      expect(result.entries[0].tax_receiver_id).toBeNull();
    });

    it('should handle null ref_type filter', async () => {
      const entries = [
        createTestEntry({ id: BigInt(9000018), ref_type: 'player_donation' }),
        createTestEntry({ id: BigInt(9000019), ref_type: 'corporation_account_withdrawal' }),
      ];

      await insertJournalEntries(entries);

      const result = await findJournalEntriesForDisplay({
        division: TEST_DIVISION,
        refType: null,
        limit: 10,
        offset: 0,
      });

      expect(result.entries.length).toBe(2);
      expect(result.total).toBe(2);
    });
  });
});
