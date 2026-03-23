import { query, queryOne } from '../../db';

export interface PublicFleetRow {
  id: number;
  scheduled_at: Date;
  timezone: string | null;
  duration_minutes: number | null;
  fleet_type_id: number;
  fleet_type_name: string;
  fleet_type_description: string | null;
  fc_id: number;
  fc_name: string;
  fc_rank: string;
  title: string | null;
  description: string | null;
  staging_system: string | null;
  comms_channel: string | null;
  status: string;
  actual_start_time: Date | null;
  actual_end_time: Date | null;
  participant_count: number | null;
  created_at: Date | null;
  updated_at: Date | null;
  created_by: string | null;
  updated_by: string | null;
}

export async function findUpcomingPublicFleets(limit: number = 10): Promise<PublicFleetRow[]> {
  return query<PublicFleetRow>(
    `SELECT
       f.id, f.scheduled_at, f.timezone, f.duration_minutes,
       f.fleet_type_id,
       ft.name as fleet_type_name,
       ft.description as fleet_type_description,
       f.fc_id,
       fc.main_character_name as fc_name,
       fc.rank as fc_rank,
       f.title, f.description, f.staging_system, f.comms_channel,
       f.status,
       f.actual_start_time, f.actual_end_time, f.participant_count,
       f.created_at, f.updated_at,
       f.created_by::text, f.updated_by::text
     FROM bb.fleets f
     JOIN bb.fleet_types ft ON f.fleet_type_id = ft.id
     JOIN bb.fleet_commanders fc ON f.fc_id = fc.id
     WHERE f.status IN ('scheduled', 'in_progress')
       AND (f.scheduled_at >= NOW() OR f.status = 'in_progress')
     ORDER BY f.scheduled_at ASC
     LIMIT $1`,
    [limit]
  );
}

export async function findCalendarFleets(): Promise<PublicFleetRow[]> {
  return query<PublicFleetRow>(
    `SELECT
       f.id, f.scheduled_at, f.timezone, f.duration_minutes,
       f.fleet_type_id,
       ft.name as fleet_type_name,
       ft.description as fleet_type_description,
       f.fc_id,
       fc.main_character_name as fc_name,
       fc.rank as fc_rank,
       f.title, f.description, f.staging_system, f.comms_channel,
       f.status,
       f.actual_start_time, f.actual_end_time, f.participant_count,
       f.created_at, f.updated_at,
       f.created_by::text, f.updated_by::text
     FROM bb.fleets f
     JOIN bb.fleet_types ft ON f.fleet_type_id = ft.id
     JOIN bb.fleet_commanders fc ON f.fc_id = fc.id
     WHERE f.status IN ('scheduled', 'in_progress')
       AND (f.scheduled_at >= NOW() OR f.status = 'in_progress')
     ORDER BY f.scheduled_at ASC`
  );
}

export interface PublicFleetFilters {
  from_date?: Date | null;
  to_date?: Date | null;
  limit: number;
  include_completed?: boolean;
}

export async function findPublicFleets(filters: PublicFleetFilters): Promise<PublicFleetRow[]> {
  const statuses = filters.include_completed
    ? `('scheduled', 'in_progress', 'completed')`
    : `('scheduled', 'in_progress')`;
  const conditions = [`f.status IN ${statuses}`];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (filters.from_date) {
    conditions.push(`f.scheduled_at >= $${paramIndex++}`);
    params.push(filters.from_date);
  } else {
    conditions.push(`(f.scheduled_at >= NOW() OR f.status = 'in_progress')`);
  }

  if (filters.to_date) {
    conditions.push(`f.scheduled_at <= $${paramIndex++}`);
    params.push(filters.to_date);
  }

  params.push(filters.limit);

  return query<PublicFleetRow>(
    `SELECT
       f.id, f.scheduled_at, f.timezone, f.duration_minutes,
       f.fleet_type_id,
       ft.name as fleet_type_name,
       ft.description as fleet_type_description,
       f.fc_id,
       fc.main_character_name as fc_name,
       fc.rank as fc_rank,
       f.title, f.description, f.staging_system, f.comms_channel,
       f.status,
       f.actual_start_time, f.actual_end_time, f.participant_count,
       f.created_at, f.updated_at,
       f.created_by::text, f.updated_by::text
     FROM bb.fleets f
     JOIN bb.fleet_types ft ON f.fleet_type_id = ft.id
     JOIN bb.fleet_commanders fc ON f.fc_id = fc.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY f.scheduled_at ASC
     LIMIT $${paramIndex}`,
    params
  );
}

export interface FleetSignupDataRow {
  id: number;
  title: string | null;
  fleet_type_name: string;
  fc_name: string;
  scheduled_at: Date;
  status: string | null;
  staging_system: string | null;
}

export interface FleetSignupParticipantRow {
  id: number;
  character_name: string;
  role: string | null;
}

export interface FleetSignupData {
  fleet: FleetSignupDataRow;
  participants: FleetSignupParticipantRow[];
}

export async function findFleetForSignup(fleetId: number): Promise<FleetSignupData | null> {
  const fleet = await queryOne<FleetSignupDataRow>(
    `SELECT f.id, f.title, ft.name as fleet_type_name, fc.main_character_name as fc_name,
            f.scheduled_at, f.status, f.staging_system
     FROM bb.fleets f
     JOIN bb.fleet_types ft ON f.fleet_type_id = ft.id
     JOIN bb.fleet_commanders fc ON f.fc_id = fc.id
     WHERE f.id = $1`,
    [fleetId]
  );

  if (!fleet) {
    return null;
  }

  const participants = await query<FleetSignupParticipantRow>(
    `SELECT id, character_name, role
     FROM bb.fleet_participants
     WHERE fleet_id = $1
     ORDER BY added_at ASC`,
    [fleetId]
  );

  return { fleet, participants };
}
