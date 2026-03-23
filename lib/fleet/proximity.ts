import {
  findFirstFleetInTimeRange,
  findFleetsInTimeRange,
  FleetWithRelationsRow,
} from '@/lib/queries/fleets';
import type { FleetProximity } from '@/types';
import {
  MS_PER_HOUR,
  MS_PER_MINUTE,
  DEFAULT_FLEET_DURATION_MINUTES,
  FLEET_PROXIMITY_BUFFER_HOURS,
} from '@/lib/constants/time';

function fleetToProximity(fleet: FleetWithRelationsRow, durationMinutes: number): FleetProximity {
  return {
    fleet_id: fleet.id,
    fleet_type_name: fleet.fleet_type_name,
    fc_name: fleet.fc_name,
    scheduled_at: fleet.scheduled_at.toISOString(),
    duration_minutes: durationMinutes,
  };
}

export async function checkFleetProximity(killmailTime: Date): Promise<FleetProximity | null> {
  const bufferMs = FLEET_PROXIMITY_BUFFER_HOURS * MS_PER_HOUR;
  const searchStart = new Date(killmailTime.getTime() - bufferMs);
  const statuses = ['scheduled', 'in_progress', 'completed'];

  const fleet = await findFirstFleetInTimeRange(searchStart, killmailTime, statuses);

  if (!fleet) return null;

  const fleetStart = new Date(fleet.scheduled_at);
  const durationMinutes = fleet.duration_minutes || DEFAULT_FLEET_DURATION_MINUTES;
  const fleetEnd = new Date(fleetStart.getTime() + durationMinutes * MS_PER_MINUTE);

  if (killmailTime >= fleetStart && killmailTime <= fleetEnd) {
    return fleetToProximity(fleet, durationMinutes);
  }

  return null;
}

export async function checkFleetProximityBatch(
  killmailTimes: Array<{ id: number; time: Date }>
): Promise<Map<number, FleetProximity>> {
  const results = new Map<number, FleetProximity>();

  if (killmailTimes.length === 0) return results;

  const minTime = new Date(Math.min(...killmailTimes.map((k) => k.time.getTime())));
  const maxTime = new Date(Math.max(...killmailTimes.map((k) => k.time.getTime())));

  const bufferMs = FLEET_PROXIMITY_BUFFER_HOURS * MS_PER_HOUR;
  const searchStart = new Date(minTime.getTime() - bufferMs);
  const statuses = ['scheduled', 'in_progress', 'completed'];

  const fleets = await findFleetsInTimeRange(searchStart, maxTime, statuses);

  for (const { id, time } of killmailTimes) {
    for (const fleet of fleets) {
      const fleetStart = new Date(fleet.scheduled_at);
      const durationMinutes = fleet.duration_minutes || DEFAULT_FLEET_DURATION_MINUTES;
      const fleetEnd = new Date(fleetStart.getTime() + durationMinutes * MS_PER_MINUTE);

      if (time >= fleetStart && time <= fleetEnd) {
        results.set(id, fleetToProximity(fleet, durationMinutes));
        break;
      }
    }
  }

  return results;
}
