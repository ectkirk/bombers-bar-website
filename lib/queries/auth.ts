import { query, queryOne } from '../db';
import { QueryBuilder } from './queryBuilder';

export interface UserRow {
  id: number;
  character_id: bigint;
  character_name: string;
  corporation_id: bigint | null;
  corporation_name: string | null;
  alliance_id: bigint | null;
  alliance_name: string | null;
  first_login: Date | null;
  last_login: Date | null;
  login_count: number | null;
  is_active: boolean | null;
  notes: string | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export async function findUserByCharacterId(characterId: number): Promise<UserRow | null> {
  return queryOne<UserRow>(`SELECT * FROM bb.users WHERE character_id = $1`, [characterId]);
}

export async function upsertUserOnLogin(
  characterId: number,
  characterName: string,
  corporationId: number | null,
  corporationName: string | null,
  allianceId: number | null,
  allianceName: string | null
): Promise<UserRow> {
  const result = await queryOne<UserRow>(
    `INSERT INTO bb.users (
      character_id, character_name, corporation_id, corporation_name,
      alliance_id, alliance_name, first_login, last_login, login_count
    ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW(), 1)
    ON CONFLICT (character_id) DO UPDATE SET
      character_name = EXCLUDED.character_name,
      corporation_id = EXCLUDED.corporation_id,
      corporation_name = EXCLUDED.corporation_name,
      alliance_id = EXCLUDED.alliance_id,
      alliance_name = EXCLUDED.alliance_name,
      last_login = NOW(),
      login_count = bb.users.login_count + 1,
      updated_at = NOW()
    RETURNING *`,
    [characterId, characterName, corporationId, corporationName, allianceId, allianceName]
  );
  return result!;
}

export interface AdminTokenRow {
  key: string;
  token: string;
  updated_at: Date | null;
}

export async function getAdminToken(key: string): Promise<string | null> {
  const result = await queryOne<AdminTokenRow>(`SELECT * FROM bb.admin_tokens WHERE key = $1`, [
    key,
  ]);
  return result?.token ?? null;
}

export async function upsertAdminToken(key: string, token: string): Promise<void> {
  await query(
    `INSERT INTO bb.admin_tokens (key, token, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET
       token = EXCLUDED.token,
       updated_at = NOW()`,
    [key, token]
  );
}

export async function deleteAdminToken(key: string): Promise<void> {
  await query(`DELETE FROM bb.admin_tokens WHERE key = $1`, [key]);
}

export interface FleetCommanderRow {
  id: number;
  status: string;
  rank: string;
  main_character_id: bigint;
  main_character_name: string;
  bb_corp_alt_id: bigint | null;
  bb_corp_alt_name: string | null;
  additional_alts: unknown;
  notes: string | null;
  access_level: string | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export async function getFCAccessLevelByCharacterId(characterId: number): Promise<string | null> {
  const result = await queryOne<{ access_level: string | null }>(
    `SELECT access_level FROM bb.fleet_commanders
     WHERE (main_character_id = $1 OR bb_corp_alt_id = $1)
       AND LOWER(status) = 'active'
     LIMIT 1`,
    [characterId]
  );
  return result?.access_level ?? null;
}

export async function findFCByCharacterId(characterId: number): Promise<FleetCommanderRow | null> {
  return queryOne<FleetCommanderRow>(
    `SELECT * FROM bb.fleet_commanders
     WHERE (main_character_id = $1 OR bb_corp_alt_id = $1)
       AND LOWER(status) = 'active'
     LIMIT 1`,
    [characterId]
  );
}

export async function findFCById(id: number): Promise<FleetCommanderRow | null> {
  return queryOne<FleetCommanderRow>(`SELECT * FROM bb.fleet_commanders WHERE id = $1`, [id]);
}

export interface FCListParams {
  status?: string;
  rank?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function listFleetCommanders(
  params: FCListParams = {}
): Promise<{ fcs: FleetCommanderRow[]; total: number }> {
  const { status, rank, search, limit = 500, offset = 0 } = params;

  const qb = new QueryBuilder();
  qb.addRaw("status != 'Deleted'");
  if (status) qb.addEquals('status', status);
  if (rank) qb.addEquals('rank', rank);
  if (search && search.trim()) {
    qb.addILike(['main_character_name', 'bb_corp_alt_name', 'notes'], search.trim());
  }
  const { whereClause, values: queryParams, nextIndex } = qb.build();

  const countParams = [...queryParams];
  const listParams = [...queryParams, limit, offset];

  const [fcs, countResult] = await Promise.all([
    query<FleetCommanderRow>(
      `SELECT * FROM bb.fleet_commanders
       ${whereClause}
       ORDER BY rank ASC, main_character_name ASC
       LIMIT $${nextIndex} OFFSET $${nextIndex + 1}`,
      listParams
    ),
    queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM bb.fleet_commanders ${whereClause}`,
      countParams
    ),
  ]);

  return {
    fcs,
    total: parseInt(countResult?.count ?? '0', 10),
  };
}

export interface CreateFCParams {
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

export async function createFleetCommander(params: CreateFCParams): Promise<FleetCommanderRow> {
  const result = await queryOne<FleetCommanderRow>(
    `INSERT INTO bb.fleet_commanders (
      status, rank, main_character_id, main_character_name,
      bb_corp_alt_id, bb_corp_alt_name, additional_alts, notes, access_level
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING *`,
    [
      params.status,
      params.rank,
      params.main_character_id,
      params.main_character_name,
      params.bb_corp_alt_id ?? null,
      params.bb_corp_alt_name ?? null,
      JSON.stringify(params.additional_alts ?? []),
      params.notes ?? null,
      params.access_level ?? null,
    ]
  );
  return result!;
}

export interface UpdateFCParams {
  id: number;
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

export async function updateFleetCommander(
  params: UpdateFCParams
): Promise<FleetCommanderRow | null> {
  const setClauses: string[] = ['updated_at = NOW()'];
  const queryParams: unknown[] = [];
  let paramIndex = 1;

  if (params.status !== undefined) {
    setClauses.push(`status = $${paramIndex++}`);
    queryParams.push(params.status);
  }
  if (params.rank !== undefined) {
    setClauses.push(`rank = $${paramIndex++}`);
    queryParams.push(params.rank);
  }
  if (params.main_character_id !== undefined) {
    setClauses.push(`main_character_id = $${paramIndex++}`);
    queryParams.push(params.main_character_id);
  }
  if (params.main_character_name !== undefined) {
    setClauses.push(`main_character_name = $${paramIndex++}`);
    queryParams.push(params.main_character_name);
  }
  if (params.bb_corp_alt_id !== undefined) {
    setClauses.push(`bb_corp_alt_id = $${paramIndex++}`);
    queryParams.push(params.bb_corp_alt_id);
  }
  if (params.bb_corp_alt_name !== undefined) {
    setClauses.push(`bb_corp_alt_name = $${paramIndex++}`);
    queryParams.push(params.bb_corp_alt_name);
  }
  if (params.additional_alts !== undefined) {
    setClauses.push(`additional_alts = $${paramIndex++}`);
    queryParams.push(JSON.stringify(params.additional_alts));
  }
  if (params.notes !== undefined) {
    setClauses.push(`notes = $${paramIndex++}`);
    queryParams.push(params.notes);
  }
  if (params.access_level !== undefined) {
    setClauses.push(`access_level = $${paramIndex++}`);
    queryParams.push(params.access_level);
  }

  queryParams.push(params.id);

  return queryOne<FleetCommanderRow>(
    `UPDATE bb.fleet_commanders
     SET ${setClauses.join(', ')}
     WHERE id = $${paramIndex}
     RETURNING *`,
    queryParams
  );
}

export async function softDeleteFleetCommander(id: number): Promise<FleetCommanderRow | null> {
  return queryOne<FleetCommanderRow>(
    `UPDATE bb.fleet_commanders
     SET status = 'Deleted', updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [id]
  );
}
