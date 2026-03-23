import { query, queryOne, queryRaw } from '../db';
import { QueryBuilder } from './queryBuilder';

export interface BanRow {
  id: number;
  name: string;
  esi_id: string | null;
  type: string;
  bb_banned: boolean | null;
  xup_banned: boolean | null;
  hk_banned: boolean | null;
  banned_by: string | null;
  reason: string | null;
  ban_date: Date | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export interface BanListParams {
  type?: string | null;
  banType?: 'bb' | 'xup' | 'hk' | null;
  search?: string | null;
  limit: number;
  offset: number;
}

export interface CreateBanData {
  name: string;
  esi_id?: number | null;
  type: string;
  bb_banned?: boolean;
  xup_banned?: boolean;
  hk_banned?: boolean;
  banned_by?: string | null;
  reason?: string | null;
  ban_date?: Date;
}

export interface UpdateBanData {
  name?: string;
  esi_id?: number | null;
  type?: string;
  bb_banned?: boolean;
  xup_banned?: boolean;
  hk_banned?: boolean;
  banned_by?: string | null;
  reason?: string | null;
  ban_date?: Date | null;
}

function buildBanWhereClause(params: BanListParams) {
  const qb = new QueryBuilder();
  if (params.type) qb.addEquals('type', params.type);
  if (params.banType === 'bb') qb.addRaw('bb_banned = true');
  else if (params.banType === 'xup') qb.addRaw('xup_banned = true');
  else if (params.banType === 'hk') qb.addRaw('hk_banned = true');
  if (params.search?.trim()) {
    qb.addILike(['name', 'reason', 'banned_by'], params.search.trim());
  }
  return qb.build();
}

export async function findBans(params: BanListParams): Promise<{ bans: BanRow[]; total: number }> {
  const { whereClause, values, nextIndex } = buildBanWhereClause(params);

  const countResult = await queryOne<{ count: string }>(
    `SELECT COUNT(*) as count FROM bb.ban_list ${whereClause}`,
    values
  );
  const total = parseInt(countResult?.count ?? '0', 10);

  const bans = await query<BanRow>(
    `SELECT id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
            banned_by, reason, ban_date, created_at, updated_at
     FROM bb.ban_list
     ${whereClause}
     ORDER BY name ASC
     LIMIT $${nextIndex} OFFSET $${nextIndex + 1}`,
    [...values, params.limit, params.offset]
  );

  return { bans, total };
}

export async function findBanById(id: number): Promise<BanRow | null> {
  return queryOne<BanRow>(
    `SELECT id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
            banned_by, reason, ban_date, created_at, updated_at
     FROM bb.ban_list
     WHERE id = $1`,
    [id]
  );
}

export async function findBanByEsiId(
  esiId: number,
  banType: 'bb' | 'xup' | 'hk'
): Promise<BanRow | null> {
  const column = banType === 'bb' ? 'bb_banned' : banType === 'xup' ? 'xup_banned' : 'hk_banned';
  return queryOne<BanRow>(
    `SELECT id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
            banned_by, reason, ban_date, created_at, updated_at
     FROM bb.ban_list
     WHERE esi_id = $1 AND ${column} = true`,
    [esiId]
  );
}

export async function findBanByName(
  name: string,
  banType: 'bb' | 'xup' | 'hk'
): Promise<BanRow | null> {
  const column = banType === 'bb' ? 'bb_banned' : banType === 'xup' ? 'xup_banned' : 'hk_banned';
  return queryOne<BanRow>(
    `SELECT id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
            banned_by, reason, ban_date, created_at, updated_at
     FROM bb.ban_list
     WHERE LOWER(name) = LOWER($1) AND ${column} = true`,
    [name]
  );
}

export async function findBannedByEsiIds(
  esiIds: number[],
  banType: 'bb' | 'xup' | 'hk'
): Promise<BanRow[]> {
  if (esiIds.length === 0) return [];
  const column = banType === 'bb' ? 'bb_banned' : banType === 'xup' ? 'xup_banned' : 'hk_banned';
  return query<BanRow>(
    `SELECT id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
            banned_by, reason, ban_date, created_at, updated_at
     FROM bb.ban_list
     WHERE esi_id = ANY($1) AND ${column} = true`,
    [esiIds]
  );
}

export async function findBannedByNames(
  names: string[],
  banType: 'bb' | 'xup' | 'hk'
): Promise<BanRow[]> {
  if (names.length === 0) return [];
  const column = banType === 'bb' ? 'bb_banned' : banType === 'xup' ? 'xup_banned' : 'hk_banned';
  const lowerNames = names.map((n) => n.toLowerCase());
  return query<BanRow>(
    `SELECT id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
            banned_by, reason, ban_date, created_at, updated_at
     FROM bb.ban_list
     WHERE LOWER(name) = ANY($1) AND ${column} = true`,
    [lowerNames]
  );
}

export async function findAllBans(banType: 'bb' | 'xup' | 'hk' | 'all'): Promise<BanRow[]> {
  let whereClause: string;
  if (banType === 'all') {
    whereClause = 'WHERE bb_banned = true OR xup_banned = true OR hk_banned = true';
  } else {
    const column = banType === 'bb' ? 'bb_banned' : banType === 'xup' ? 'xup_banned' : 'hk_banned';
    whereClause = `WHERE ${column} = true`;
  }

  return query<BanRow>(
    `SELECT id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
            banned_by, reason, ban_date, created_at, updated_at
     FROM bb.ban_list
     ${whereClause}
     ORDER BY name ASC`
  );
}

export async function createBan(data: CreateBanData): Promise<BanRow> {
  const result = await queryOne<BanRow>(
    `INSERT INTO bb.ban_list (name, esi_id, type, bb_banned, xup_banned, hk_banned, banned_by, reason, ban_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
               banned_by, reason, ban_date, created_at, updated_at`,
    [
      data.name,
      data.esi_id ?? null,
      data.type,
      data.bb_banned ?? false,
      data.xup_banned ?? false,
      data.hk_banned ?? false,
      data.banned_by ?? null,
      data.reason ?? null,
      data.ban_date ?? new Date(),
    ]
  );
  if (!result) {
    throw new Error('Failed to create ban');
  }
  return result;
}

export async function updateBan(id: number, data: UpdateBanData): Promise<BanRow | null> {
  const setClauses: string[] = ['updated_at = NOW()'];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (data.name !== undefined) {
    setClauses.push(`name = $${paramIndex++}`);
    values.push(data.name);
  }
  if (data.esi_id !== undefined) {
    setClauses.push(`esi_id = $${paramIndex++}`);
    values.push(data.esi_id);
  }
  if (data.type !== undefined) {
    setClauses.push(`type = $${paramIndex++}`);
    values.push(data.type);
  }
  if (data.bb_banned !== undefined) {
    setClauses.push(`bb_banned = $${paramIndex++}`);
    values.push(data.bb_banned);
  }
  if (data.xup_banned !== undefined) {
    setClauses.push(`xup_banned = $${paramIndex++}`);
    values.push(data.xup_banned);
  }
  if (data.hk_banned !== undefined) {
    setClauses.push(`hk_banned = $${paramIndex++}`);
    values.push(data.hk_banned);
  }
  if (data.banned_by !== undefined) {
    setClauses.push(`banned_by = $${paramIndex++}`);
    values.push(data.banned_by);
  }
  if (data.reason !== undefined) {
    setClauses.push(`reason = $${paramIndex++}`);
    values.push(data.reason);
  }
  if (data.ban_date !== undefined) {
    setClauses.push(`ban_date = $${paramIndex++}`);
    values.push(data.ban_date);
  }

  values.push(id);

  return queryOne<BanRow>(
    `UPDATE bb.ban_list
     SET ${setClauses.join(', ')}
     WHERE id = $${paramIndex}
     RETURNING id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
               banned_by, reason, ban_date, created_at, updated_at`,
    values
  );
}

export async function deleteBan(id: number): Promise<BanRow | null> {
  return queryOne<BanRow>(
    `DELETE FROM bb.ban_list
     WHERE id = $1
     RETURNING id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
               banned_by, reason, ban_date, created_at, updated_at`,
    [id]
  );
}

export async function upsertBan(data: CreateBanData): Promise<BanRow> {
  const result = await queryOne<BanRow>(
    `INSERT INTO bb.ban_list (name, esi_id, type, bb_banned, xup_banned, hk_banned, banned_by, reason, ban_date, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
     ON CONFLICT (name)
     DO UPDATE SET
       esi_id = EXCLUDED.esi_id,
       type = EXCLUDED.type,
       bb_banned = EXCLUDED.bb_banned,
       xup_banned = EXCLUDED.xup_banned,
       hk_banned = EXCLUDED.hk_banned,
       banned_by = EXCLUDED.banned_by,
       reason = EXCLUDED.reason,
       ban_date = EXCLUDED.ban_date,
       updated_at = NOW()
     RETURNING id, name, esi_id::text, type, bb_banned, xup_banned, hk_banned,
               banned_by, reason, ban_date, created_at, updated_at`,
    [
      data.name,
      data.esi_id ?? null,
      data.type,
      data.bb_banned ?? false,
      data.xup_banned ?? false,
      data.hk_banned ?? false,
      data.banned_by ?? null,
      data.reason ?? null,
      data.ban_date ?? new Date(),
    ]
  );
  if (!result) {
    throw new Error('Failed to upsert ban');
  }
  return result;
}

export async function removeBanByName(
  name: string,
  banType: 'bb' | 'xup' | 'hk' | 'all'
): Promise<boolean> {
  if (banType === 'all') {
    const result = await queryRaw(`DELETE FROM bb.ban_list WHERE LOWER(name) = LOWER($1)`, [name]);
    return (result.rowCount ?? 0) > 0;
  }

  const column = banType === 'bb' ? 'bb_banned' : banType === 'xup' ? 'xup_banned' : 'hk_banned';

  await query(
    `UPDATE bb.ban_list SET ${column} = false, updated_at = NOW() WHERE LOWER(name) = LOWER($1)`,
    [name]
  );

  const cleanupResult = await queryRaw(
    `DELETE FROM bb.ban_list
     WHERE LOWER(name) = LOWER($1)
       AND bb_banned = false
       AND xup_banned = false
       AND hk_banned = false`,
    [name]
  );

  return (cleanupResult.rowCount ?? 0) > 0;
}
