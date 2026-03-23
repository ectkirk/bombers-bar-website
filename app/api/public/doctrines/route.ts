import { NextRequest, NextResponse } from 'next/server';
import { handleRouteError } from '@/lib/api/errorHandler';
import { findPublicDoctrines, FleetTypeWithDoctrinesRow } from '@/lib/queries/doctrines';

interface FleetTypeGroup {
  fleet_type_id: number;
  fleet_type_name: string;
  fleet_type_description: string | null;
  fleet_type_order: number;
  doctrines: {
    id: number;
    name: string;
    ship_type_id: number;
    ship_name: string;
    ship_group_id: number | null;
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
    display_order: number | null;
  }[];
}

function groupDoctrinesByFleetType(rows: FleetTypeWithDoctrinesRow[]): FleetTypeGroup[] {
  const fleetTypeMap = new Map<number, FleetTypeGroup>();

  for (const row of rows) {
    let group = fleetTypeMap.get(row.fleet_type_id);

    if (!group) {
      group = {
        fleet_type_id: row.fleet_type_id,
        fleet_type_name: row.fleet_type_name,
        fleet_type_description: row.fleet_type_description,
        fleet_type_order: row.fleet_type_order,
        doctrines: [],
      };
      fleetTypeMap.set(row.fleet_type_id, group);
    }

    group.doctrines.push({
      id: row.doctrine_id,
      name: row.doctrine_name,
      ship_type_id: Number(row.ship_type_id),
      ship_name: row.ship_name,
      ship_group_id: row.ship_group_id ? Number(row.ship_group_id) : null,
      ship_group_name: row.ship_group_name,
      high_slots: row.high_slots,
      mid_slots: row.mid_slots,
      low_slots: row.low_slots,
      rig_slots: row.rig_slots,
      subsystem_slots: row.subsystem_slots,
      high_slot_modules: row.high_slot_modules,
      mid_slot_modules: row.mid_slot_modules,
      low_slot_modules: row.low_slot_modules,
      rig_modules: row.rig_modules,
      subsystem_modules: row.subsystem_modules,
      drone_bay: row.drone_bay,
      cargo_items: row.cargo_items,
      notes: row.notes,
      display_order: row.doctrine_display_order,
    });
  }

  return Array.from(fleetTypeMap.values())
    .filter((group) => group.doctrines.length > 0)
    .sort((a, b) => a.fleet_type_name.localeCompare(b.fleet_type_name));
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fleetTypeId = searchParams.get('fleet_type_id');

    const rows = await findPublicDoctrines(fleetTypeId ? parseInt(fleetTypeId) : null);

    const result = groupDoctrinesByFleetType(rows);

    return NextResponse.json({
      success: true,
      fleet_types: result,
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch doctrines', 'PUBLIC');
  }
}
