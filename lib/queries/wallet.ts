import { query, queryOne, queryRaw } from '../db';

export interface WalletJournalRow {
  id: bigint;
  division: number;
  amount: string;
  balance: string;
  context_id: bigint | null;
  context_id_type: string | null;
  context_id_name: string | null;
  date: Date;
  description: string;
  first_party_id: bigint | null;
  first_party_name: string | null;
  reason: string | null;
  ref_type: string;
  second_party_id: bigint | null;
  second_party_name: string | null;
  tax: string | null;
  tax_receiver_id: bigint | null;
  tax_receiver_name: string | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export interface WalletJournalInsert {
  id: bigint;
  division: number;
  amount: number;
  balance: number;
  context_id: bigint | null;
  context_id_type: string | null;
  context_id_name: string | null;
  date: Date;
  description: string;
  first_party_id: bigint | null;
  first_party_name: string | null;
  reason: string | null;
  ref_type: string;
  second_party_id: bigint | null;
  second_party_name: string | null;
  tax: number | null;
  tax_receiver_id: bigint | null;
  tax_receiver_name: string | null;
}

const JOURNAL_SELECT_COLUMNS = `
  id, division, amount, balance, context_id, context_id_type, context_id_name,
  date, description, first_party_id, first_party_name, reason, ref_type,
  second_party_id, second_party_name, tax, tax_receiver_id, tax_receiver_name,
  created_at, updated_at
`;

export async function findLastJournalEntryId(division: number): Promise<bigint | null> {
  const row = await queryOne<{ id: bigint }>(
    `SELECT id FROM bb.wallet_journal WHERE division = $1 ORDER BY id DESC LIMIT 1`,
    [division]
  );
  return row?.id ?? null;
}

export async function insertJournalEntries(entries: WalletJournalInsert[]): Promise<number> {
  if (entries.length === 0) return 0;

  const values: unknown[] = [];
  const placeholders: string[] = [];
  let paramIndex = 1;

  for (const entry of entries) {
    placeholders.push(
      `($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, ` +
        `$${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, ` +
        `$${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, ` +
        `$${paramIndex++}, $${paramIndex++}, $${paramIndex++})`
    );
    values.push(
      entry.id,
      entry.division,
      entry.amount,
      entry.balance,
      entry.context_id,
      entry.context_id_type,
      entry.context_id_name,
      entry.date,
      entry.description,
      entry.first_party_id,
      entry.first_party_name,
      entry.reason,
      entry.ref_type,
      entry.second_party_id,
      entry.second_party_name,
      entry.tax,
      entry.tax_receiver_id,
      entry.tax_receiver_name
    );
  }

  const result = await queryRaw(
    `INSERT INTO bb.wallet_journal (
      id, division, amount, balance, context_id, context_id_type, context_id_name,
      date, description, first_party_id, first_party_name, reason, ref_type,
      second_party_id, second_party_name, tax, tax_receiver_id, tax_receiver_name
    ) VALUES ${placeholders.join(', ')}
    ON CONFLICT (id, division) DO NOTHING`,
    values
  );

  return result.rowCount ?? 0;
}

export async function findMatchingJournalEntry(
  srpId: number,
  killmailId: bigint | null,
  characterId: bigint
): Promise<WalletJournalRow | null> {
  const killmailIdStr = killmailId?.toString() ?? '';

  return queryOne<WalletJournalRow>(
    `SELECT ${JOURNAL_SELECT_COLUMNS}
     FROM bb.wallet_journal
     WHERE ref_type = 'corporation_account_withdrawal'
       AND (reason = $1 OR reason = $2)
       AND second_party_id = $3
     ORDER BY date DESC
     LIMIT 1`,
    [srpId.toString(), killmailIdStr, characterId]
  );
}

export interface WalletJournalListParams {
  division: number;
  refType?: string | null;
  limit: number;
  offset: number;
}

export async function findJournalEntries(
  params: WalletJournalListParams
): Promise<WalletJournalRow[]> {
  const { division, refType, limit, offset } = params;

  if (refType) {
    return query<WalletJournalRow>(
      `SELECT ${JOURNAL_SELECT_COLUMNS}
       FROM bb.wallet_journal
       WHERE division = $1 AND ref_type = $2
       ORDER BY date DESC
       LIMIT $3 OFFSET $4`,
      [division, refType, limit, offset]
    );
  }

  return query<WalletJournalRow>(
    `SELECT ${JOURNAL_SELECT_COLUMNS}
     FROM bb.wallet_journal
     WHERE division = $1
     ORDER BY date DESC
     LIMIT $2 OFFSET $3`,
    [division, limit, offset]
  );
}

export async function countJournalEntries(
  division: number,
  refType?: string | null
): Promise<number> {
  if (refType) {
    const row = await queryOne<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM bb.wallet_journal WHERE division = $1 AND ref_type = $2`,
      [division, refType]
    );
    return parseInt(row?.count ?? '0', 10);
  }

  const row = await queryOne<{ count: string }>(
    `SELECT COUNT(*)::text as count FROM bb.wallet_journal WHERE division = $1`,
    [division]
  );
  return parseInt(row?.count ?? '0', 10);
}

export interface WalletJournalDisplayRow {
  id: string;
  division: number;
  date: Date;
  ref_type: string;
  amount: string;
  balance: string;
  first_party_id: string | null;
  first_party_name: string | null;
  second_party_id: string | null;
  second_party_name: string | null;
  context_id: string | null;
  context_id_name: string | null;
  reason: string | null;
  description: string;
  tax: string | null;
  tax_receiver_id: string | null;
  tax_receiver_name: string | null;
}

export async function findJournalEntriesForDisplay(params: {
  division: number;
  refType?: string | null;
  limit: number;
  offset: number;
}): Promise<{ entries: WalletJournalDisplayRow[]; total: number }> {
  const { division, refType, limit, offset } = params;

  const conditions: string[] = ['division = $1'];
  const queryParams: unknown[] = [division];
  let paramIndex = 2;

  if (refType) {
    conditions.push(`ref_type = $${paramIndex++}`);
    queryParams.push(refType);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const countParams = [...queryParams];

  queryParams.push(limit, offset);

  const [entries, countResult] = await Promise.all([
    query<WalletJournalDisplayRow>(
      `SELECT
        id::text as id,
        division,
        date,
        ref_type,
        amount::text,
        balance::text,
        first_party_id::text,
        first_party_name,
        second_party_id::text,
        second_party_name,
        context_id::text,
        context_id_name,
        reason,
        description,
        tax::text,
        tax_receiver_id::text,
        tax_receiver_name
       FROM bb.wallet_journal
       ${whereClause}
       ORDER BY date DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      queryParams
    ),
    queryOne<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM bb.wallet_journal ${whereClause}`,
      countParams
    ),
  ]);

  return {
    entries,
    total: parseInt(countResult?.count ?? '0', 10),
  };
}
