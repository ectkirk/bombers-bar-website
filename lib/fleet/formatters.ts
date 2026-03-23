import type { FleetManagement } from '@/types';

export interface FleetDisplayInfo {
  day: number;
  month: number;
  time: string;
  fcName: string;
  fleetType: string;
  titleSuffix: string;
}

export function extractFleetDisplayInfo(fleet: FleetManagement): FleetDisplayInfo {
  const date = new Date(fleet.scheduled_at);
  return {
    day: date.getUTCDate(),
    month: date.getUTCMonth() + 1,
    time: date.toISOString().slice(11, 16).replace(':', ''),
    fcName: fleet.fc_name || 'TBD',
    fleetType: fleet.fleet_type_name || 'Fleet',
    titleSuffix: fleet.title ? ` - ${fleet.title}` : '',
  };
}

export function formatFleetLine(fleet: FleetManagement): string {
  const info = extractFleetDisplayInfo(fleet);
  return `${info.day}/${info.month} ${info.time} ${info.fleetType} w/ ${info.fcName}${info.titleSuffix}`;
}
