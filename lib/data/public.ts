import type { FleetManagement, Doctrine, FleetStatus } from '@/types';
import type { FleetTypeWithDoctrines } from '@/types/api';

import { findUpcomingPublicFleets, type PublicFleetRow } from '@/lib/queries/fleets';
import { findPublicDoctrines, type FleetTypeWithDoctrinesRow } from '@/lib/queries/doctrines';
import { updateFleetStatuses } from '@/lib/fleet/statusUpdater';
import { logger } from '@/lib/utils/logger';

export async function getUpcomingFleets(limit: number = 10): Promise<FleetManagement[]> {
  try {
    await updateFleetStatuses();

    const fleets = await findUpcomingPublicFleets(limit);

    return fleets.map(
      (f: PublicFleetRow): FleetManagement => ({
        id: f.id,
        scheduled_at: f.scheduled_at.toISOString(),
        timezone: f.timezone ?? 'UTC',
        duration_minutes: f.duration_minutes ?? 120,
        fleet_type_id: f.fleet_type_id,
        fleet_type_name: f.fleet_type_name,
        fleet_type_description: f.fleet_type_description ?? undefined,
        fc_id: f.fc_id,
        fc_name: f.fc_name,
        fc_rank: f.fc_rank,
        title: f.title,
        description: f.description,
        staging_system: f.staging_system,
        comms_channel: f.comms_channel,
        status: f.status as FleetStatus,
        actual_start_time: f.actual_start_time?.toISOString() ?? null,
        actual_end_time: f.actual_end_time?.toISOString() ?? null,
        participant_count: f.participant_count ?? 0,
        created_at: f.created_at?.toISOString() ?? new Date().toISOString(),
        updated_at: f.updated_at?.toISOString() ?? new Date().toISOString(),
        created_by: f.created_by ? Number(f.created_by) : 0,
        updated_by: f.updated_by ? Number(f.updated_by) : null,
      })
    );
  } catch (error) {
    logger.error('Error fetching public fleets', error, { module: 'PUBLIC_DATA' });
    return [];
  }
}

export async function getActiveDoctrines(): Promise<FleetTypeWithDoctrines[]> {
  try {
    const rows = await findPublicDoctrines();

    const fleetTypeMap = new Map<number, FleetTypeWithDoctrines>();

    for (const row of rows) {
      if (!fleetTypeMap.has(row.fleet_type_id)) {
        fleetTypeMap.set(row.fleet_type_id, {
          fleet_type_id: row.fleet_type_id,
          fleet_type_name: row.fleet_type_name,
          fleet_type_description: row.fleet_type_description,
          fleet_type_order: row.fleet_type_order,
          doctrines: [],
        });
      }

      const fleetType = fleetTypeMap.get(row.fleet_type_id)!;
      fleetType.doctrines.push(mapRowToDoctrine(row));
    }

    return Array.from(fleetTypeMap.values()).sort((a, b) =>
      a.fleet_type_name.localeCompare(b.fleet_type_name)
    );
  } catch (error) {
    logger.error('Error fetching public doctrines', error, { module: 'PUBLIC_DATA' });
    return [];
  }
}

function mapRowToDoctrine(row: FleetTypeWithDoctrinesRow): Doctrine {
  return {
    id: row.doctrine_id,
    name: row.doctrine_name,
    ship_type_id: Number(row.ship_type_id),
    ship_name: row.ship_name,
    ship_group_id: row.ship_group_id ? Number(row.ship_group_id) : null,
    ship_group_name: row.ship_group_name,
    high_slots: row.high_slots ?? 0,
    mid_slots: row.mid_slots ?? 0,
    low_slots: row.low_slots ?? 0,
    rig_slots: row.rig_slots ?? 0,
    subsystem_slots: row.subsystem_slots ?? 0,
    high_slot_modules: (row.high_slot_modules ?? []) as Doctrine['high_slot_modules'],
    mid_slot_modules: (row.mid_slot_modules ?? []) as Doctrine['mid_slot_modules'],
    low_slot_modules: (row.low_slot_modules ?? []) as Doctrine['low_slot_modules'],
    rig_modules: (row.rig_modules ?? []) as Doctrine['rig_modules'],
    subsystem_modules: (row.subsystem_modules ?? []) as Doctrine['subsystem_modules'],
    drone_bay: (row.drone_bay ?? []) as Doctrine['drone_bay'],
    cargo_items: (row.cargo_items ?? []) as Doctrine['cargo_items'],
    notes: row.notes,
    display_order: row.doctrine_display_order ?? 0,
    is_active: true,
    created_at: '',
    updated_at: '',
  };
}
