import { query, queryOne } from '../../db';

export interface FleetTypeRow {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean | null;
  display_order: number | null;
  created_at: Date | null;
  updated_at: Date | null;
  created_by: string | null;
  updated_by: string | null;
}

export async function findFleetTypeById(id: number): Promise<FleetTypeRow | null> {
  return queryOne<FleetTypeRow>(`SELECT * FROM bb.fleet_types WHERE id = $1`, [id]);
}

export async function findFleetTypeByName(name: string): Promise<FleetTypeRow | null> {
  return queryOne<FleetTypeRow>(`SELECT * FROM bb.fleet_types WHERE name = $1`, [name]);
}

export interface FleetTypeWithCountsRow extends FleetTypeRow {
  doctrine_count: number;
  active_doctrine_count: number;
}

export async function findFleetTypes(includeInactive: boolean): Promise<FleetTypeRow[]> {
  const whereClause = includeInactive ? '' : 'WHERE is_active = true';
  return query<FleetTypeRow>(
    `SELECT * FROM bb.fleet_types ${whereClause} ORDER BY display_order ASC, name ASC`
  );
}

export async function findFleetTypesWithCounts(
  includeInactive: boolean
): Promise<FleetTypeWithCountsRow[]> {
  const whereClause = includeInactive ? '' : 'WHERE ft.is_active = true';
  return query<FleetTypeWithCountsRow>(
    `SELECT ft.*,
      COALESCE((SELECT COUNT(*) FROM bb.fleet_type_doctrines ftd WHERE ftd.fleet_type_id = ft.id), 0)::int as doctrine_count,
      COALESCE((SELECT COUNT(*) FROM bb.fleet_type_doctrines ftd
        JOIN bb.doctrines d ON ftd.doctrine_id = d.id
        WHERE ftd.fleet_type_id = ft.id AND d.is_active = true), 0)::int as active_doctrine_count
     FROM bb.fleet_types ft
     ${whereClause}
     ORDER BY ft.display_order ASC, ft.name ASC`
  );
}

export interface CreateFleetTypeData {
  name: string;
  description: string | null;
  display_order: number;
  created_by: string;
}

export async function createFleetType(data: CreateFleetTypeData): Promise<FleetTypeRow> {
  const result = await queryOne<FleetTypeRow>(
    `INSERT INTO bb.fleet_types (name, description, display_order, created_by, updated_by)
     VALUES ($1, $2, $3, $4, $4)
     RETURNING *`,
    [data.name, data.description, data.display_order, data.created_by]
  );

  if (!result) {
    throw new Error('Failed to create fleet type');
  }

  return result;
}

export interface UpdateFleetTypeData {
  name?: string;
  description?: string | null;
  is_active?: boolean;
  display_order?: number;
  updated_by: string;
}

export async function updateFleetType(
  id: number,
  data: UpdateFleetTypeData
): Promise<FleetTypeRow | null> {
  const setClauses: string[] = ['updated_at = NOW()'];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (data.name !== undefined) {
    setClauses.push(`name = $${paramIndex++}`);
    params.push(data.name);
  }
  if (data.description !== undefined) {
    setClauses.push(`description = $${paramIndex++}`);
    params.push(data.description);
  }
  if (data.is_active !== undefined) {
    setClauses.push(`is_active = $${paramIndex++}`);
    params.push(data.is_active);
  }
  if (data.display_order !== undefined) {
    setClauses.push(`display_order = $${paramIndex++}`);
    params.push(data.display_order);
  }

  setClauses.push(`updated_by = $${paramIndex++}`);
  params.push(data.updated_by);
  params.push(id);

  return queryOne<FleetTypeRow>(
    `UPDATE bb.fleet_types SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
    params
  );
}

export interface FleetTypeWithDoctrineCountRow extends FleetTypeRow {
  doctrine_assignment_count: number;
}

export async function findFleetTypeWithDoctrineCount(
  id: number
): Promise<FleetTypeWithDoctrineCountRow | null> {
  return queryOne<FleetTypeWithDoctrineCountRow>(
    `SELECT ft.*, COALESCE(
      (SELECT COUNT(*) FROM bb.fleet_type_doctrines ftd WHERE ftd.fleet_type_id = ft.id), 0
    )::int as doctrine_assignment_count
     FROM bb.fleet_types ft WHERE ft.id = $1`,
    [id]
  );
}

export async function deleteFleetType(id: number): Promise<void> {
  await query(`DELETE FROM bb.fleet_types WHERE id = $1`, [id]);
}
