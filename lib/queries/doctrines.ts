import { query, queryOne, queryRaw } from '../db';

export interface DoctrineRow {
  id: number;
  name: string;
  ship_type_id: string;
  ship_name: string;
  ship_group_id: string | null;
  ship_group_name: string | null;
  high_slots: number | null;
  mid_slots: number | null;
  low_slots: number | null;
  rig_slots: number | null;
  subsystem_slots: number | null;
  launcher_hardpoints: number | null;
  turret_hardpoints: number | null;
  cargo_capacity: string | null;
  high_slot_modules: unknown;
  mid_slot_modules: unknown;
  low_slot_modules: unknown;
  rig_modules: unknown;
  subsystem_modules: unknown;
  drone_bay: unknown;
  cargo_items: unknown;
  notes: string | null;
  is_active: boolean | null;
  display_order: number | null;
  created_at: Date | null;
  updated_at: Date | null;
  created_by: string | null;
  updated_by: string | null;
}

export interface FleetTypeDoctrineRow {
  id: number;
  fleet_type_id: number;
  doctrine_id: number;
  created_at: Date;
}

export interface FleetTypeWithDoctrinesRow {
  fleet_type_id: number;
  fleet_type_name: string;
  fleet_type_description: string | null;
  fleet_type_order: number;
  doctrine_id: number;
  doctrine_name: string;
  ship_type_id: string;
  ship_name: string;
  ship_group_id: string | null;
  ship_group_name: string | null;
  high_slots: number | null;
  mid_slots: number | null;
  low_slots: number | null;
  rig_slots: number | null;
  subsystem_slots: number | null;
  high_slot_modules: unknown;
  mid_slot_modules: unknown;
  low_slot_modules: unknown;
  rig_modules: unknown;
  subsystem_modules: unknown;
  drone_bay: unknown;
  cargo_items: unknown;
  notes: string | null;
  doctrine_display_order: number | null;
}

export interface DoctrineWithAssignmentRow extends DoctrineRow {
  assignment_id: number;
  assigned_at: Date;
}

export interface CreateDoctrineData {
  name: string;
  ship_type_id: number;
  ship_name: string;
  ship_group_id?: number | null;
  ship_group_name?: string | null;
  high_slots?: number;
  mid_slots?: number;
  low_slots?: number;
  rig_slots?: number;
  subsystem_slots?: number;
  high_slot_modules?: unknown;
  mid_slot_modules?: unknown;
  low_slot_modules?: unknown;
  rig_modules?: unknown;
  subsystem_modules?: unknown;
  drone_bay?: unknown;
  cargo_items?: unknown;
  notes?: string | null;
  display_order?: number;
  created_by: number;
}

export interface UpdateDoctrineData {
  name?: string;
  high_slot_modules?: unknown;
  mid_slot_modules?: unknown;
  low_slot_modules?: unknown;
  rig_modules?: unknown;
  subsystem_modules?: unknown;
  drone_bay?: unknown;
  cargo_items?: unknown;
  notes?: string | null;
  is_active?: boolean;
  display_order?: number;
  updated_by: number;
}

const DOCTRINE_COLUMNS = `
  id, name, ship_type_id::text, ship_name, ship_group_id::text, ship_group_name,
  high_slots, mid_slots, low_slots, rig_slots, subsystem_slots,
  launcher_hardpoints, turret_hardpoints, cargo_capacity::text,
  high_slot_modules, mid_slot_modules, low_slot_modules, rig_modules,
  subsystem_modules, drone_bay, cargo_items,
  notes, is_active, display_order, created_at, updated_at,
  created_by::text, updated_by::text
`;

export async function findDoctrineById(id: number): Promise<DoctrineRow | null> {
  return queryOne<DoctrineRow>(`SELECT ${DOCTRINE_COLUMNS} FROM bb.doctrines WHERE id = $1`, [id]);
}

export async function findDoctrines(params: {
  includeInactive?: boolean;
  search?: string | null;
  shipTypeId?: number | null;
}): Promise<DoctrineRow[]> {
  const conditions: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (!params.includeInactive) {
    conditions.push('is_active = true');
  }

  if (params.search?.trim()) {
    const searchTerm = `%${params.search.trim()}%`;
    conditions.push(`(name ILIKE $${paramIndex} OR ship_name ILIKE $${paramIndex})`);
    values.push(searchTerm);
    paramIndex++;
  }

  if (params.shipTypeId) {
    conditions.push(`ship_type_id = $${paramIndex++}`);
    values.push(params.shipTypeId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  return query<DoctrineRow>(
    `SELECT ${DOCTRINE_COLUMNS}
     FROM bb.doctrines
     ${whereClause}
     ORDER BY ship_group_name ASC, ship_name ASC, name ASC`,
    values
  );
}

export async function findDoctrineByName(name: string): Promise<DoctrineRow | null> {
  return queryOne<DoctrineRow>(`SELECT ${DOCTRINE_COLUMNS} FROM bb.doctrines WHERE name = $1`, [
    name,
  ]);
}

export async function createDoctrine(data: CreateDoctrineData): Promise<DoctrineRow> {
  const result = await queryOne<DoctrineRow>(
    `INSERT INTO bb.doctrines (
       name, ship_type_id, ship_name, ship_group_id, ship_group_name,
       high_slots, mid_slots, low_slots, rig_slots, subsystem_slots,
       high_slot_modules, mid_slot_modules, low_slot_modules, rig_modules,
       subsystem_modules, drone_bay, cargo_items,
       notes, display_order, created_by, updated_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $20)
     RETURNING ${DOCTRINE_COLUMNS}`,
    [
      data.name,
      data.ship_type_id,
      data.ship_name,
      data.ship_group_id ?? null,
      data.ship_group_name ?? null,
      data.high_slots ?? 0,
      data.mid_slots ?? 0,
      data.low_slots ?? 0,
      data.rig_slots ?? 0,
      data.subsystem_slots ?? 0,
      JSON.stringify(data.high_slot_modules ?? []),
      JSON.stringify(data.mid_slot_modules ?? []),
      JSON.stringify(data.low_slot_modules ?? []),
      JSON.stringify(data.rig_modules ?? []),
      JSON.stringify(data.subsystem_modules ?? []),
      JSON.stringify(data.drone_bay ?? []),
      JSON.stringify(data.cargo_items ?? []),
      data.notes ?? null,
      data.display_order ?? 0,
      data.created_by,
    ]
  );
  if (!result) {
    throw new Error('Failed to create doctrine');
  }
  return result;
}

export async function updateDoctrine(
  id: number,
  data: UpdateDoctrineData
): Promise<DoctrineRow | null> {
  const setClauses: string[] = ['updated_at = NOW()', `updated_by = ${data.updated_by}`];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (data.name !== undefined) {
    setClauses.push(`name = $${paramIndex++}`);
    values.push(data.name);
  }
  if (data.high_slot_modules !== undefined) {
    setClauses.push(`high_slot_modules = $${paramIndex++}`);
    values.push(JSON.stringify(data.high_slot_modules));
  }
  if (data.mid_slot_modules !== undefined) {
    setClauses.push(`mid_slot_modules = $${paramIndex++}`);
    values.push(JSON.stringify(data.mid_slot_modules));
  }
  if (data.low_slot_modules !== undefined) {
    setClauses.push(`low_slot_modules = $${paramIndex++}`);
    values.push(JSON.stringify(data.low_slot_modules));
  }
  if (data.rig_modules !== undefined) {
    setClauses.push(`rig_modules = $${paramIndex++}`);
    values.push(JSON.stringify(data.rig_modules));
  }
  if (data.subsystem_modules !== undefined) {
    setClauses.push(`subsystem_modules = $${paramIndex++}`);
    values.push(JSON.stringify(data.subsystem_modules));
  }
  if (data.drone_bay !== undefined) {
    setClauses.push(`drone_bay = $${paramIndex++}`);
    values.push(JSON.stringify(data.drone_bay));
  }
  if (data.cargo_items !== undefined) {
    setClauses.push(`cargo_items = $${paramIndex++}`);
    values.push(JSON.stringify(data.cargo_items));
  }
  if (data.notes !== undefined) {
    setClauses.push(`notes = $${paramIndex++}`);
    values.push(data.notes);
  }
  if (data.is_active !== undefined) {
    setClauses.push(`is_active = $${paramIndex++}`);
    values.push(data.is_active);
  }
  if (data.display_order !== undefined) {
    setClauses.push(`display_order = $${paramIndex++}`);
    values.push(data.display_order);
  }

  values.push(id);

  return queryOne<DoctrineRow>(
    `UPDATE bb.doctrines
     SET ${setClauses.join(', ')}
     WHERE id = $${paramIndex}
     RETURNING ${DOCTRINE_COLUMNS}`,
    values
  );
}

export async function deleteDoctrine(id: number): Promise<{ name: string } | null> {
  return queryOne<{ name: string }>(`DELETE FROM bb.doctrines WHERE id = $1 RETURNING name`, [id]);
}

export async function getDoctrineShipName(id: number): Promise<string | null> {
  const result = await queryOne<{ ship_name: string }>(
    `SELECT ship_name FROM bb.doctrines WHERE id = $1`,
    [id]
  );
  return result?.ship_name ?? null;
}

export async function findFleetTypeDoctrines(
  fleetTypeId: number
): Promise<DoctrineWithAssignmentRow[]> {
  return query<DoctrineWithAssignmentRow>(
    `SELECT
       d.id, d.name, d.ship_type_id::text, d.ship_name, d.ship_group_id::text, d.ship_group_name,
       d.high_slots, d.mid_slots, d.low_slots, d.rig_slots, d.subsystem_slots,
       d.launcher_hardpoints, d.turret_hardpoints, d.cargo_capacity::text,
       d.high_slot_modules, d.mid_slot_modules, d.low_slot_modules, d.rig_modules,
       d.subsystem_modules, d.drone_bay, d.cargo_items,
       d.notes, d.is_active, d.display_order, d.created_at, d.updated_at,
       d.created_by::text, d.updated_by::text,
       ftd.id as assignment_id, ftd.created_at as assigned_at
     FROM bb.fleet_type_doctrines ftd
     JOIN bb.doctrines d ON ftd.doctrine_id = d.id
     WHERE ftd.fleet_type_id = $1
     ORDER BY d.ship_group_name ASC, d.ship_name ASC, d.name ASC`,
    [fleetTypeId]
  );
}

export async function createFleetTypeDoctrine(
  fleetTypeId: number,
  doctrineId: number
): Promise<FleetTypeDoctrineRow> {
  const result = await queryOne<FleetTypeDoctrineRow>(
    `INSERT INTO bb.fleet_type_doctrines (fleet_type_id, doctrine_id)
     VALUES ($1, $2)
     RETURNING id, fleet_type_id, doctrine_id, created_at`,
    [fleetTypeId, doctrineId]
  );
  if (!result) {
    throw new Error('Failed to create fleet type doctrine assignment');
  }
  return result;
}

export async function deleteFleetTypeDoctrine(
  fleetTypeId: number,
  doctrineId: number
): Promise<number> {
  const result = await queryRaw(
    `DELETE FROM bb.fleet_type_doctrines
     WHERE fleet_type_id = $1 AND doctrine_id = $2`,
    [fleetTypeId, doctrineId]
  );
  return result.rowCount ?? 0;
}

export async function findPublicDoctrines(
  fleetTypeId?: number | null
): Promise<FleetTypeWithDoctrinesRow[]> {
  const conditions = ['ft.is_active = true', 'd.is_active = true'];
  const values: unknown[] = [];

  if (fleetTypeId) {
    conditions.push('ft.id = $1');
    values.push(fleetTypeId);
  }

  return query<FleetTypeWithDoctrinesRow>(
    `SELECT
       ft.id as fleet_type_id,
       ft.name as fleet_type_name,
       ft.description as fleet_type_description,
       ft.display_order as fleet_type_order,
       d.id as doctrine_id,
       d.name as doctrine_name,
       d.ship_type_id::text,
       d.ship_name,
       d.ship_group_id::text,
       d.ship_group_name,
       d.high_slots,
       d.mid_slots,
       d.low_slots,
       d.rig_slots,
       d.subsystem_slots,
       d.high_slot_modules,
       d.mid_slot_modules,
       d.low_slot_modules,
       d.rig_modules,
       d.subsystem_modules,
       d.drone_bay,
       d.cargo_items,
       d.notes,
       d.display_order as doctrine_display_order
     FROM bb.fleet_types ft
     JOIN bb.fleet_type_doctrines ftd ON ft.id = ftd.fleet_type_id
     JOIN bb.doctrines d ON ftd.doctrine_id = d.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY ft.display_order ASC, ft.name ASC, d.display_order ASC, d.name ASC`,
    values
  );
}
