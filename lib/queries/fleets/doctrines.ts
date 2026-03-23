import { query, queryOne, queryRaw } from '../../db';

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
  launcher_hardpoints: number | null;
  turret_hardpoints: number | null;
  cargo_capacity: string | null;
  high_slot_modules: unknown;
  mid_slot_modules: unknown;
  low_slot_modules: unknown;
  rig_modules: unknown;
  cargo_items: unknown;
  notes: string | null;
  is_active: boolean | null;
  display_order: number | null;
  created_at: Date | null;
  updated_at: Date | null;
  created_by: string | null;
  updated_by: string | null;
  drone_bay: unknown;
  subsystem_slots: number | null;
  subsystem_modules: unknown;
}

export interface FleetTypeDoctrineRow extends DoctrineRow {
  assignment_id: number;
  assigned_at: Date;
}

export async function findFleetTypeDoctrines(fleetTypeId: number): Promise<FleetTypeDoctrineRow[]> {
  return query<FleetTypeDoctrineRow>(
    `SELECT d.*, ftd.id as assignment_id, ftd.created_at as assigned_at
     FROM bb.fleet_type_doctrines ftd
     JOIN bb.doctrines d ON ftd.doctrine_id = d.id
     WHERE ftd.fleet_type_id = $1
     ORDER BY d.ship_group_name ASC`,
    [fleetTypeId]
  );
}

export interface FleetTypeDoctrineAssignmentRow {
  id: number;
  fleet_type_id: number;
  doctrine_id: number;
  created_at: Date;
}

export async function createFleetTypeDoctrineAssignment(
  fleetTypeId: number,
  doctrineId: number
): Promise<FleetTypeDoctrineAssignmentRow> {
  const result = await queryOne<FleetTypeDoctrineAssignmentRow>(
    `INSERT INTO bb.fleet_type_doctrines (fleet_type_id, doctrine_id)
     VALUES ($1, $2)
     RETURNING *`,
    [fleetTypeId, doctrineId]
  );

  if (!result) {
    throw new Error('Failed to create fleet type doctrine assignment');
  }

  return result;
}

export async function deleteFleetTypeDoctrineAssignment(
  fleetTypeId: number,
  doctrineId: number
): Promise<number> {
  const result = await queryRaw(
    `DELETE FROM bb.fleet_type_doctrines WHERE fleet_type_id = $1 AND doctrine_id = $2`,
    [fleetTypeId, doctrineId]
  );
  return result.rowCount ?? 0;
}
