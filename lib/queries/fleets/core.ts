import { query, queryOne, queryRaw } from '../../db';

export interface FleetRow {
  id: number;
  scheduled_at: Date;
  timezone: string | null;
  duration_minutes: number | null;
  fleet_type_id: number;
  fc_id: number;
  title: string | null;
  description: string | null;
  staging_system: string | null;
  comms_channel: string | null;
  status: string | null;
  actual_start_time: Date | null;
  actual_end_time: Date | null;
  participant_count: number | null;
  imminent_notified_at: Date | null;
  started_notified_at: Date | null;
  created_at: Date | null;
  updated_at: Date | null;
  created_by: string | null;
  updated_by: string | null;
}

export interface FleetWithRelationsRow extends FleetRow {
  fleet_type_name: string;
  fleet_type_description: string | null;
  fc_name: string;
  fc_rank: string | null;
  fc_character_id: string;
}

const FLEET_COLUMNS = `
  f.id, f.scheduled_at, f.timezone, f.duration_minutes, f.fleet_type_id, f.fc_id,
  f.title, f.description, f.staging_system, f.comms_channel, f.status,
  f.actual_start_time, f.actual_end_time, f.participant_count,
  f.imminent_notified_at, f.started_notified_at,
  f.created_at, f.updated_at, f.created_by, f.updated_by
`;

const FLEET_WITH_RELATIONS_COLUMNS = `
  ${FLEET_COLUMNS},
  ft.name as fleet_type_name,
  ft.description as fleet_type_description,
  fc.main_character_name as fc_name,
  fc.rank as fc_rank,
  fc.main_character_id as fc_character_id
`;

const FLEET_JOINS = `
  FROM bb.fleets f
  JOIN bb.fleet_types ft ON f.fleet_type_id = ft.id
  JOIN bb.fleet_commanders fc ON f.fc_id = fc.id
`;

export async function findFleetsForImminentAlert(
  now: Date,
  alertThreshold: Date
): Promise<FleetWithRelationsRow[]> {
  return query<FleetWithRelationsRow>(
    `SELECT ${FLEET_WITH_RELATIONS_COLUMNS}
     ${FLEET_JOINS}
     WHERE f.status = 'scheduled'
       AND f.scheduled_at > $1
       AND f.scheduled_at <= $2
       AND f.imminent_notified_at IS NULL`,
    [now, alertThreshold]
  );
}

export async function updateFleetImminentNotified(fleetId: number, now: Date): Promise<void> {
  await query(`UPDATE bb.fleets SET imminent_notified_at = $1 WHERE id = $2`, [now, fleetId]);
}

export async function findFleetsToStart(now: Date): Promise<FleetWithRelationsRow[]> {
  return query<FleetWithRelationsRow>(
    `SELECT ${FLEET_WITH_RELATIONS_COLUMNS}
     ${FLEET_JOINS}
     WHERE f.status = 'scheduled'
       AND f.scheduled_at <= $1`,
    [now]
  );
}

export async function updateFleetStarted(
  fleetId: number,
  now: Date,
  notificationSent: boolean
): Promise<void> {
  if (notificationSent) {
    await query(
      `UPDATE bb.fleets SET status = 'in_progress', started_notified_at = $1, updated_at = $1 WHERE id = $2`,
      [now, fleetId]
    );
  } else {
    await query(`UPDATE bb.fleets SET status = 'in_progress', updated_at = $1 WHERE id = $2`, [
      now,
      fleetId,
    ]);
  }
}

export interface FleetForCompletionRow {
  id: number;
  scheduled_at: Date;
  duration_minutes: number | null;
}

export async function findInProgressFleets(): Promise<FleetForCompletionRow[]> {
  return query<FleetForCompletionRow>(
    `SELECT id, scheduled_at, duration_minutes FROM bb.fleets WHERE status = 'in_progress'`
  );
}

export async function updateFleetsCompleted(fleetIds: number[], now: Date): Promise<number> {
  if (fleetIds.length === 0) return 0;
  const result = await queryRaw(
    `UPDATE bb.fleets SET status = 'completed', updated_at = $1 WHERE id = ANY($2)`,
    [now, fleetIds]
  );
  return result.rowCount ?? 0;
}

export async function findUpcomingScheduledFleets(
  now: Date,
  windowEnd: Date
): Promise<FleetWithRelationsRow[]> {
  return query<FleetWithRelationsRow>(
    `SELECT ${FLEET_WITH_RELATIONS_COLUMNS}
     ${FLEET_JOINS}
     WHERE f.status = 'scheduled'
       AND f.scheduled_at >= $1
       AND f.scheduled_at <= $2
     ORDER BY f.scheduled_at ASC`,
    [now, windowEnd]
  );
}

export async function findFleetsInTimeRange(
  searchStart: Date,
  searchEnd: Date,
  statuses: string[]
): Promise<FleetWithRelationsRow[]> {
  return query<FleetWithRelationsRow>(
    `SELECT ${FLEET_WITH_RELATIONS_COLUMNS}
     ${FLEET_JOINS}
     WHERE f.status = ANY($1)
       AND f.scheduled_at >= $2
       AND f.scheduled_at <= $3
     ORDER BY f.scheduled_at DESC`,
    [statuses, searchStart, searchEnd]
  );
}

export async function findFirstFleetInTimeRange(
  searchStart: Date,
  searchEnd: Date,
  statuses: string[]
): Promise<FleetWithRelationsRow | null> {
  return queryOne<FleetWithRelationsRow>(
    `SELECT ${FLEET_WITH_RELATIONS_COLUMNS}
     ${FLEET_JOINS}
     WHERE f.status = ANY($1)
       AND f.scheduled_at >= $2
       AND f.scheduled_at <= $3
     ORDER BY f.scheduled_at DESC
     LIMIT 1`,
    [statuses, searchStart, searchEnd]
  );
}

export interface FleetFilters {
  status?: string;
  fc_id?: number;
  fleet_type_id?: number;
  from_date?: Date;
  to_date?: Date;
}

export interface FleetsWithCountResult {
  fleets: FleetWithRelationsRow[];
  total: number;
}

export async function findFleetsWithFilters(
  filters: FleetFilters,
  limit: number,
  offset: number
): Promise<FleetsWithCountResult> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (filters.status) {
    conditions.push(`f.status = $${paramIndex++}`);
    params.push(filters.status);
  }
  if (filters.fc_id) {
    conditions.push(`f.fc_id = $${paramIndex++}`);
    params.push(filters.fc_id);
  }
  if (filters.fleet_type_id) {
    conditions.push(`f.fleet_type_id = $${paramIndex++}`);
    params.push(filters.fleet_type_id);
  }
  if (filters.from_date) {
    conditions.push(`f.scheduled_at >= $${paramIndex++}`);
    params.push(filters.from_date);
  }
  if (filters.to_date) {
    conditions.push(`f.scheduled_at <= $${paramIndex++}`);
    params.push(filters.to_date);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [fleets, countResult] = await Promise.all([
    query<FleetWithRelationsRow>(
      `SELECT ${FLEET_WITH_RELATIONS_COLUMNS}
       ${FLEET_JOINS}
       ${whereClause}
       ORDER BY f.scheduled_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(`SELECT COUNT(*) as count FROM bb.fleets f ${whereClause}`, params),
  ]);

  return {
    fleets,
    total: parseInt(countResult[0]?.count ?? '0', 10),
  };
}

export async function findFleetById(id: number): Promise<FleetWithRelationsRow | null> {
  return queryOne<FleetWithRelationsRow>(
    `SELECT ${FLEET_WITH_RELATIONS_COLUMNS}
     ${FLEET_JOINS}
     WHERE f.id = $1`,
    [id]
  );
}

export async function findFleetByIdBasic(id: number): Promise<FleetRow | null> {
  return queryOne<FleetRow>(`SELECT ${FLEET_COLUMNS} FROM bb.fleets f WHERE f.id = $1`, [id]);
}

export interface CreateFleetData {
  scheduled_at: Date;
  timezone: string;
  duration_minutes: number;
  fleet_type_id: number;
  fc_id: number;
  title: string | null;
  description: string | null;
  staging_system: string | null;
  comms_channel: string | null;
  created_by: string;
}

export async function createFleet(data: CreateFleetData): Promise<FleetWithRelationsRow> {
  const result = await queryOne<{ id: number }>(
    `INSERT INTO bb.fleets (
      scheduled_at, timezone, duration_minutes, fleet_type_id, fc_id,
      title, description, staging_system, comms_channel, status, created_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'scheduled', $10)
    RETURNING id`,
    [
      data.scheduled_at,
      data.timezone,
      data.duration_minutes,
      data.fleet_type_id,
      data.fc_id,
      data.title,
      data.description,
      data.staging_system,
      data.comms_channel,
      data.created_by,
    ]
  );

  if (!result) {
    throw new Error('Failed to create fleet');
  }

  const fleet = await findFleetById(result.id);
  if (!fleet) {
    throw new Error('Failed to fetch created fleet');
  }

  return fleet;
}

export interface UpdateFleetData {
  scheduled_at?: Date;
  timezone?: string;
  duration_minutes?: number;
  fleet_type_id?: number;
  fc_id?: number;
  title?: string | null;
  description?: string | null;
  staging_system?: string | null;
  comms_channel?: string | null;
  status?: string;
  actual_start_time?: Date | null;
  actual_end_time?: Date | null;
  participant_count?: number;
  imminent_notified_at?: Date | null;
  started_notified_at?: Date | null;
  updated_by: string;
}

export async function updateFleet(
  id: number,
  data: UpdateFleetData
): Promise<FleetWithRelationsRow> {
  const setClauses: string[] = ['updated_at = NOW()'];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (data.scheduled_at !== undefined) {
    setClauses.push(`scheduled_at = $${paramIndex++}`);
    params.push(data.scheduled_at);
  }
  if (data.timezone !== undefined) {
    setClauses.push(`timezone = $${paramIndex++}`);
    params.push(data.timezone);
  }
  if (data.duration_minutes !== undefined) {
    setClauses.push(`duration_minutes = $${paramIndex++}`);
    params.push(data.duration_minutes);
  }
  if (data.fleet_type_id !== undefined) {
    setClauses.push(`fleet_type_id = $${paramIndex++}`);
    params.push(data.fleet_type_id);
  }
  if (data.fc_id !== undefined) {
    setClauses.push(`fc_id = $${paramIndex++}`);
    params.push(data.fc_id);
  }
  if (data.title !== undefined) {
    setClauses.push(`title = $${paramIndex++}`);
    params.push(data.title);
  }
  if (data.description !== undefined) {
    setClauses.push(`description = $${paramIndex++}`);
    params.push(data.description);
  }
  if (data.staging_system !== undefined) {
    setClauses.push(`staging_system = $${paramIndex++}`);
    params.push(data.staging_system);
  }
  if (data.comms_channel !== undefined) {
    setClauses.push(`comms_channel = $${paramIndex++}`);
    params.push(data.comms_channel);
  }
  if (data.status !== undefined) {
    setClauses.push(`status = $${paramIndex++}`);
    params.push(data.status);
  }
  if (data.actual_start_time !== undefined) {
    setClauses.push(`actual_start_time = $${paramIndex++}`);
    params.push(data.actual_start_time);
  }
  if (data.actual_end_time !== undefined) {
    setClauses.push(`actual_end_time = $${paramIndex++}`);
    params.push(data.actual_end_time);
  }
  if (data.participant_count !== undefined) {
    setClauses.push(`participant_count = $${paramIndex++}`);
    params.push(data.participant_count);
  }
  if (data.imminent_notified_at !== undefined) {
    setClauses.push(`imminent_notified_at = $${paramIndex++}`);
    params.push(data.imminent_notified_at);
  }
  if (data.started_notified_at !== undefined) {
    setClauses.push(`started_notified_at = $${paramIndex++}`);
    params.push(data.started_notified_at);
  }

  setClauses.push(`updated_by = $${paramIndex++}`);
  params.push(data.updated_by);
  params.push(id);

  await query(`UPDATE bb.fleets SET ${setClauses.join(', ')} WHERE id = $${paramIndex}`, params);

  const fleet = await findFleetById(id);
  if (!fleet) {
    throw new Error('Failed to fetch updated fleet');
  }

  return fleet;
}

export async function cancelFleet(id: number, updatedBy: string): Promise<FleetWithRelationsRow> {
  await query(
    `UPDATE bb.fleets SET status = 'cancelled', updated_by = $1, updated_at = NOW() WHERE id = $2`,
    [updatedBy, id]
  );

  const fleet = await findFleetById(id);
  if (!fleet) {
    throw new Error('Failed to fetch cancelled fleet');
  }

  return fleet;
}

export interface FleetCommanderRow {
  id: number;
  status: string;
  rank: string;
  main_character_id: string;
  main_character_name: string;
  bb_corp_alt_id: string | null;
  bb_corp_alt_name: string | null;
  additional_alts: unknown;
  notes: string | null;
  access_level: string | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export async function findAllFleetCommanders(): Promise<FleetCommanderRow[]> {
  return query<FleetCommanderRow>(`SELECT * FROM bb.fleet_commanders`);
}

export async function findActiveFleetCommanderById(id: number): Promise<FleetCommanderRow | null> {
  return queryOne<FleetCommanderRow>(
    `SELECT * FROM bb.fleet_commanders WHERE id = $1 AND LOWER(status) = 'active'`,
    [id]
  );
}
