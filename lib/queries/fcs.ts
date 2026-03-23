import { query, queryOne } from '../db';
import { QueryBuilder } from './queryBuilder';

export interface FCRow {
  id: number;
  status: string;
  rank: string;
  main_character_id: string;
  main_character_name: string;
  bb_corp_alt_id: string | null;
  bb_corp_alt_name: string | null;
  additional_alts: unknown;
  notes: string | null;
  access_level: string | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export interface FCListParams {
  status?: string | null;
  rank?: string | null;
  search?: string | null;
  limit: number;
  offset: number;
}

export interface CreateFCData {
  status: string;
  rank: string;
  main_character_id: number;
  main_character_name: string;
  bb_corp_alt_id?: number | null;
  bb_corp_alt_name?: string | null;
  additional_alts?: unknown;
  notes?: string | null;
  access_level?: string | null;
}

export interface UpdateFCData {
  status?: string;
  rank?: string;
  main_character_id?: number;
  main_character_name?: string;
  bb_corp_alt_id?: number | null;
  bb_corp_alt_name?: string | null;
  additional_alts?: unknown;
  notes?: string | null;
  access_level?: string | null;
}

const FC_COLUMNS = `
  id, status, rank, main_character_id::text, main_character_name,
  bb_corp_alt_id::text, bb_corp_alt_name, additional_alts,
  notes, access_level, created_at, updated_at
`;

function buildFCWhereClause(params: FCListParams) {
  const qb = new QueryBuilder();
  qb.addRaw("status != 'Deleted'");
  if (params.status) qb.addEquals('status', params.status);
  if (params.rank) qb.addEquals('rank', params.rank);
  if (params.search?.trim()) {
    qb.addILike(['main_character_name', 'bb_corp_alt_name', 'notes'], params.search.trim());
  }
  return qb.build();
}

export async function findFCs(params: FCListParams): Promise<{ fcs: FCRow[]; total: number }> {
  const { whereClause, values, nextIndex } = buildFCWhereClause(params);

  const countResult = await queryOne<{ count: string }>(
    `SELECT COUNT(*) as count FROM bb.fleet_commanders ${whereClause}`,
    values
  );
  const total = parseInt(countResult?.count ?? '0', 10);

  const fcs = await query<FCRow>(
    `SELECT ${FC_COLUMNS}
     FROM bb.fleet_commanders
     ${whereClause}
     ORDER BY rank ASC, main_character_name ASC
     LIMIT $${nextIndex} OFFSET $${nextIndex + 1}`,
    [...values, params.limit, params.offset]
  );

  return { fcs, total };
}

export async function findFCById(id: number): Promise<FCRow | null> {
  return queryOne<FCRow>(
    `SELECT ${FC_COLUMNS}
     FROM bb.fleet_commanders
     WHERE id = $1`,
    [id]
  );
}

export async function findActiveFCById(id: number): Promise<FCRow | null> {
  return queryOne<FCRow>(
    `SELECT ${FC_COLUMNS}
     FROM bb.fleet_commanders
     WHERE id = $1 AND status != 'Deleted'`,
    [id]
  );
}

export async function createFC(data: CreateFCData): Promise<FCRow> {
  const result = await queryOne<FCRow>(
    `INSERT INTO bb.fleet_commanders (
       status, rank, main_character_id, main_character_name,
       bb_corp_alt_id, bb_corp_alt_name, additional_alts,
       notes, access_level
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING ${FC_COLUMNS}`,
    [
      data.status,
      data.rank,
      data.main_character_id,
      data.main_character_name,
      data.bb_corp_alt_id ?? null,
      data.bb_corp_alt_name ?? null,
      JSON.stringify(data.additional_alts ?? []),
      data.notes ?? null,
      data.access_level ?? null,
    ]
  );
  if (!result) {
    throw new Error('Failed to create FC');
  }
  return result;
}

export async function updateFC(id: number, data: UpdateFCData): Promise<FCRow | null> {
  const setClauses: string[] = ['updated_at = NOW()'];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (data.status !== undefined) {
    setClauses.push(`status = $${paramIndex++}`);
    values.push(data.status);
  }
  if (data.rank !== undefined) {
    setClauses.push(`rank = $${paramIndex++}`);
    values.push(data.rank);
  }
  if (data.main_character_id !== undefined) {
    setClauses.push(`main_character_id = $${paramIndex++}`);
    values.push(data.main_character_id);
  }
  if (data.main_character_name !== undefined) {
    setClauses.push(`main_character_name = $${paramIndex++}`);
    values.push(data.main_character_name);
  }
  if (data.bb_corp_alt_id !== undefined) {
    setClauses.push(`bb_corp_alt_id = $${paramIndex++}`);
    values.push(data.bb_corp_alt_id);
  }
  if (data.bb_corp_alt_name !== undefined) {
    setClauses.push(`bb_corp_alt_name = $${paramIndex++}`);
    values.push(data.bb_corp_alt_name);
  }
  if (data.additional_alts !== undefined) {
    setClauses.push(`additional_alts = $${paramIndex++}`);
    values.push(JSON.stringify(data.additional_alts));
  }
  if (data.notes !== undefined) {
    setClauses.push(`notes = $${paramIndex++}`);
    values.push(data.notes);
  }
  if (data.access_level !== undefined) {
    setClauses.push(`access_level = $${paramIndex++}`);
    values.push(data.access_level);
  }

  values.push(id);

  return queryOne<FCRow>(
    `UPDATE bb.fleet_commanders
     SET ${setClauses.join(', ')}
     WHERE id = $${paramIndex}
     RETURNING ${FC_COLUMNS}`,
    values
  );
}

export async function softDeleteFC(id: number): Promise<FCRow | null> {
  return queryOne<FCRow>(
    `UPDATE bb.fleet_commanders
     SET status = 'Deleted', updated_at = NOW()
     WHERE id = $1
     RETURNING ${FC_COLUMNS}`,
    [id]
  );
}
