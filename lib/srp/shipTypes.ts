import { findActiveShipTypes } from '@/lib/queries/srp';
import type { ShipInfo, ShipsMap, GroupedShips } from '@/types/srp';

export async function getAllApprovedShips(): Promise<ShipsMap> {
  const rows = await findActiveShipTypes();

  const ships: ShipsMap = {};
  rows.forEach((row) => {
    ships[Number(row.type_id)] = {
      type_id: Number(row.type_id),
      name: row.type_name,
      group_id: Number(row.group_id),
      group_name: row.group_name,
      payout: Number(row.base_payout),
      polarized_payout: row.polarized_payout ? Number(row.polarized_payout) : null,
      fc_discretion: row.fc_discretion ?? false,
      notes: row.notes,
    };
  });

  return ships;
}

export function isApprovedShip(typeId: number, shipsMap: ShipsMap): boolean {
  return typeId in shipsMap;
}

export function getPayoutAmount(
  typeId: number,
  shipsMap: ShipsMap,
  isPolarized = false
): number | null {
  const ship = shipsMap[typeId];
  if (!ship) return null;

  if (isPolarized && ship.polarized_payout) {
    return ship.polarized_payout;
  }

  return ship.payout;
}

export function getShipInfo(typeId: number, shipsMap: ShipsMap): ShipInfo | null {
  return shipsMap[typeId] || null;
}

export function getShipsByGroup(shipsMap: ShipsMap): GroupedShips {
  const grouped: GroupedShips = {};

  Object.values(shipsMap).forEach((ship) => {
    const groupName = ship.group_name;
    if (!grouped[groupName]) {
      grouped[groupName] = [];
    }
    grouped[groupName].push({
      type_id: ship.type_id,
      name: ship.name,
      notes: ship.notes,
    });
  });

  return grouped;
}
