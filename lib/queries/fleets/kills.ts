import { query, queryOne } from '../../db';

export interface FleetKillRow {
  id: number;
  fleet_id: number;
  killmail_id: string;
  zkill_url: string;
  killmail_hash: string | null;
  hunter_id: number | null;
  drop_number: number | null;
  zkb_location_id: number | null;
  zkb_total_value: string | null;
  zkb_fitted_value: string | null;
  zkb_dropped_value: string | null;
  zkb_destroyed_value: string | null;
  kill_time: Date | null;
  solar_system_id: number | null;
  victim_character_id: string | null;
  victim_character_name: string | null;
  victim_corporation_id: number | null;
  victim_corporation_name: string | null;
  victim_alliance_id: number | null;
  victim_alliance_name: string | null;
  victim_ship_type_id: number | null;
  victim_ship_name: string | null;
  dropped_items: unknown;
  enriched_at: Date | null;
  enrichment_error: string | null;
  added_at: Date | null;
  added_by: string | null;
  updated_at: Date | null;
  updated_by: string | null;
}

export interface FleetKillWithHunterRow extends FleetKillRow {
  hunter_name: string | null;
  hunter_role: string | null;
}

export async function findFleetKills(
  fleetId: number,
  dropNumber?: number,
  hunterId?: number
): Promise<FleetKillWithHunterRow[]> {
  const conditions = ['fk.fleet_id = $1'];
  const params: unknown[] = [fleetId];
  let paramIndex = 2;

  if (dropNumber !== undefined) {
    conditions.push(`fk.drop_number = $${paramIndex++}`);
    params.push(dropNumber);
  }
  if (hunterId !== undefined) {
    conditions.push(`fk.hunter_id = $${paramIndex++}`);
    params.push(hunterId);
  }

  return query<FleetKillWithHunterRow>(
    `SELECT fk.*, fp.character_name as hunter_name, fp.role as hunter_role
     FROM bb.fleet_kills fk
     LEFT JOIN bb.fleet_participants fp ON fk.hunter_id = fp.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY fk.drop_number ASC, fk.added_at ASC`,
    params
  );
}

export interface FleetKillStatsRow {
  total_kills: number;
  total_value: string | null;
  total_dropped: string | null;
  total_drops: number;
}

export async function getFleetKillStats(fleetId: number): Promise<FleetKillStatsRow> {
  const [stats, dropCount] = await Promise.all([
    queryOne<{ count: string; total_value: string | null; total_dropped: string | null }>(
      `SELECT COUNT(*) as count, SUM(zkb_total_value) as total_value, SUM(zkb_dropped_value) as total_dropped
       FROM bb.fleet_kills WHERE fleet_id = $1`,
      [fleetId]
    ),
    query<{ drop_number: number }>(
      `SELECT DISTINCT drop_number FROM bb.fleet_kills WHERE fleet_id = $1`,
      [fleetId]
    ),
  ]);

  return {
    total_kills: parseInt(stats?.count ?? '0', 10),
    total_value: stats?.total_value ?? null,
    total_dropped: stats?.total_dropped ?? null,
    total_drops: dropCount.length,
  };
}

export async function findFleetKillByKillmailId(
  fleetId: number,
  killmailId: string
): Promise<FleetKillRow | null> {
  return queryOne<FleetKillRow>(
    `SELECT * FROM bb.fleet_kills WHERE fleet_id = $1 AND killmail_id = $2`,
    [fleetId, killmailId]
  );
}

export interface CreateFleetKillData {
  fleet_id: number;
  killmail_id: string;
  zkill_url: string;
  killmail_hash?: string | null;
  hunter_id?: number | null;
  drop_number: number;
  zkb_location_id?: number | null;
  zkb_total_value?: string | null;
  zkb_fitted_value?: string | null;
  zkb_dropped_value?: string | null;
  zkb_destroyed_value?: string | null;
  kill_time?: Date | null;
  solar_system_id?: number | null;
  victim_character_id?: string | null;
  victim_character_name?: string | null;
  victim_corporation_id?: number | null;
  victim_corporation_name?: string | null;
  victim_alliance_id?: number | null;
  victim_alliance_name?: string | null;
  victim_ship_type_id?: number | null;
  victim_ship_name?: string | null;
  dropped_items?: unknown;
  enriched_at?: Date | null;
  enrichment_error?: string | null;
  added_by: string;
}

export async function createFleetKill(data: CreateFleetKillData): Promise<FleetKillRow> {
  const result = await queryOne<FleetKillRow>(
    `INSERT INTO bb.fleet_kills (
      fleet_id, killmail_id, zkill_url, killmail_hash, hunter_id, drop_number,
      zkb_location_id, zkb_total_value, zkb_fitted_value, zkb_dropped_value, zkb_destroyed_value,
      kill_time, solar_system_id, victim_character_id, victim_character_name,
      victim_corporation_id, victim_corporation_name, victim_alliance_id, victim_alliance_name,
      victim_ship_type_id, victim_ship_name, dropped_items, enriched_at, enrichment_error, added_by
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)
    RETURNING *`,
    [
      data.fleet_id,
      data.killmail_id,
      data.zkill_url,
      data.killmail_hash ?? null,
      data.hunter_id ?? null,
      data.drop_number,
      data.zkb_location_id ?? null,
      data.zkb_total_value ?? null,
      data.zkb_fitted_value ?? null,
      data.zkb_dropped_value ?? null,
      data.zkb_destroyed_value ?? null,
      data.kill_time ?? null,
      data.solar_system_id ?? null,
      data.victim_character_id ?? null,
      data.victim_character_name ?? null,
      data.victim_corporation_id ?? null,
      data.victim_corporation_name ?? null,
      data.victim_alliance_id ?? null,
      data.victim_alliance_name ?? null,
      data.victim_ship_type_id ?? null,
      data.victim_ship_name ?? null,
      data.dropped_items ? JSON.stringify(data.dropped_items) : null,
      data.enriched_at ?? new Date(),
      data.enrichment_error ?? null,
      data.added_by,
    ]
  );

  if (!result) {
    throw new Error('Failed to create fleet kill');
  }

  return result;
}
