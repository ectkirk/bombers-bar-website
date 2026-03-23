import { query, queryOne } from '../../db';

export interface SrpShipTypeRow {
  id: number;
  type_id: bigint;
  type_name: string;
  group_id: bigint;
  group_name: string;
  base_payout: bigint;
  polarized_payout: bigint | null;
  fc_discretion: boolean | null;
  is_active: boolean | null;
  notes: string | null;
  created_at: Date | null;
  updated_at: Date | null;
  created_by: bigint | null;
  updated_by: bigint | null;
}

const SRP_SHIP_TYPE_COLUMNS = `
  id, type_id, type_name, group_id, group_name, base_payout, polarized_payout,
  fc_discretion, is_active, notes, created_at, updated_at, created_by, updated_by
`;

export async function findActiveShipTypes(): Promise<SrpShipTypeRow[]> {
  return query<SrpShipTypeRow>(
    `SELECT ${SRP_SHIP_TYPE_COLUMNS} FROM bb.srp_ship_types WHERE is_active = true`
  );
}

export async function findActiveShipTypesPublic(): Promise<
  Pick<
    SrpShipTypeRow,
    'type_name' | 'group_name' | 'base_payout' | 'polarized_payout' | 'fc_discretion' | 'notes'
  >[]
> {
  return query(
    `SELECT type_name, group_name, base_payout, polarized_payout, fc_discretion, notes
     FROM bb.srp_ship_types
     WHERE is_active = true
     ORDER BY group_name ASC, type_name ASC`
  );
}

export interface ShipTypeFilters {
  is_active?: boolean | null;
  group_name?: string;
  search?: string;
}

export async function findShipTypes(
  filters: ShipTypeFilters,
  limit: number = 500,
  offset: number = 0
): Promise<{ rows: SrpShipTypeRow[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (filters.is_active !== null && filters.is_active !== undefined) {
    conditions.push(`is_active = $${paramIndex++}`);
    params.push(filters.is_active);
  }

  if (filters.group_name) {
    conditions.push(`group_name = $${paramIndex++}`);
    params.push(filters.group_name);
  }

  if (filters.search && filters.search.trim()) {
    conditions.push(`(type_name ILIKE $${paramIndex} OR group_name ILIKE $${paramIndex})`);
    params.push(`%${filters.search.trim()}%`);
    paramIndex++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows, countResult] = await Promise.all([
    query<SrpShipTypeRow>(
      `SELECT ${SRP_SHIP_TYPE_COLUMNS}
       FROM bb.srp_ship_types
       ${whereClause}
       ORDER BY is_active DESC, group_name ASC, type_name ASC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM bb.srp_ship_types ${whereClause}`,
      params
    ),
  ]);

  return {
    rows,
    total: parseInt(countResult[0]?.count || '0', 10),
  };
}

export async function findShipTypeById(id: number): Promise<SrpShipTypeRow | null> {
  return queryOne<SrpShipTypeRow>(
    `SELECT ${SRP_SHIP_TYPE_COLUMNS} FROM bb.srp_ship_types WHERE id = $1`,
    [id]
  );
}

export async function findShipTypeByTypeId(typeId: bigint): Promise<SrpShipTypeRow | null> {
  return queryOne<SrpShipTypeRow>(
    `SELECT ${SRP_SHIP_TYPE_COLUMNS} FROM bb.srp_ship_types WHERE type_id = $1`,
    [typeId]
  );
}

export async function findShipTypeByTypeIdExcluding(
  typeId: bigint,
  excludeId: number
): Promise<SrpShipTypeRow | null> {
  return queryOne<SrpShipTypeRow>(
    `SELECT ${SRP_SHIP_TYPE_COLUMNS} FROM bb.srp_ship_types WHERE type_id = $1 AND id != $2`,
    [typeId, excludeId]
  );
}

export interface CreateShipTypeData {
  type_id: bigint;
  type_name: string;
  group_id: bigint;
  group_name: string;
  base_payout: bigint;
  polarized_payout?: bigint | null;
  fc_discretion?: boolean;
  is_active?: boolean;
  notes?: string | null;
  created_by: bigint;
}

export async function createShipType(data: CreateShipTypeData): Promise<SrpShipTypeRow> {
  const result = await queryOne<SrpShipTypeRow>(
    `INSERT INTO bb.srp_ship_types (
      type_id, type_name, group_id, group_name, base_payout, polarized_payout,
      fc_discretion, is_active, notes, created_by, updated_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10)
    RETURNING ${SRP_SHIP_TYPE_COLUMNS}`,
    [
      data.type_id,
      data.type_name,
      data.group_id,
      data.group_name,
      data.base_payout,
      data.polarized_payout ?? null,
      data.fc_discretion ?? false,
      data.is_active ?? true,
      data.notes ?? null,
      data.created_by,
    ]
  );

  if (!result) {
    throw new Error('Failed to create ship type');
  }

  return result;
}

export interface UpdateShipTypeData {
  type_id?: bigint;
  type_name?: string;
  group_id?: bigint;
  group_name?: string;
  base_payout?: bigint;
  polarized_payout?: bigint | null;
  fc_discretion?: boolean;
  is_active?: boolean;
  notes?: string | null;
  updated_by: bigint;
}

export async function updateShipType(
  id: number,
  data: UpdateShipTypeData
): Promise<SrpShipTypeRow | null> {
  const updates: string[] = [];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (data.type_id !== undefined) {
    updates.push(`type_id = $${paramIndex++}`);
    params.push(data.type_id);
  }
  if (data.type_name !== undefined) {
    updates.push(`type_name = $${paramIndex++}`);
    params.push(data.type_name);
  }
  if (data.group_id !== undefined) {
    updates.push(`group_id = $${paramIndex++}`);
    params.push(data.group_id);
  }
  if (data.group_name !== undefined) {
    updates.push(`group_name = $${paramIndex++}`);
    params.push(data.group_name);
  }
  if (data.base_payout !== undefined) {
    updates.push(`base_payout = $${paramIndex++}`);
    params.push(data.base_payout);
  }
  if (data.polarized_payout !== undefined) {
    updates.push(`polarized_payout = $${paramIndex++}`);
    params.push(data.polarized_payout);
  }
  if (data.fc_discretion !== undefined) {
    updates.push(`fc_discretion = $${paramIndex++}`);
    params.push(data.fc_discretion);
  }
  if (data.is_active !== undefined) {
    updates.push(`is_active = $${paramIndex++}`);
    params.push(data.is_active);
  }
  if (data.notes !== undefined) {
    updates.push(`notes = $${paramIndex++}`);
    params.push(data.notes);
  }

  updates.push(`updated_by = $${paramIndex++}`);
  params.push(data.updated_by);
  updates.push(`updated_at = NOW()`);

  params.push(id);

  return queryOne<SrpShipTypeRow>(
    `UPDATE bb.srp_ship_types
     SET ${updates.join(', ')}
     WHERE id = $${paramIndex}
     RETURNING ${SRP_SHIP_TYPE_COLUMNS}`,
    params
  );
}

export async function deactivateShipType(id: number): Promise<SrpShipTypeRow | null> {
  return queryOne<SrpShipTypeRow>(
    `UPDATE bb.srp_ship_types
     SET is_active = false, updated_at = NOW()
     WHERE id = $1
     RETURNING ${SRP_SHIP_TYPE_COLUMNS}`,
    [id]
  );
}
