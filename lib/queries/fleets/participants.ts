import { query, queryOne } from '../../db';

export interface FleetParticipantRow {
  id: number;
  fleet_id: number;
  character_id: string;
  character_name: string;
  role: string | null;
  added_at: Date | null;
  added_by: string | null;
}

export interface FleetParticipantWithCountRow extends FleetParticipantRow {
  kill_count: number;
}

export async function findFleetParticipants(
  fleetId: number
): Promise<FleetParticipantWithCountRow[]> {
  return query<FleetParticipantWithCountRow>(
    `SELECT fp.*, COALESCE(
      (SELECT COUNT(*) FROM bb.fleet_kills fk WHERE fk.hunter_id = fp.id), 0
    )::int as kill_count
     FROM bb.fleet_participants fp
     WHERE fp.fleet_id = $1
     ORDER BY fp.added_at ASC`,
    [fleetId]
  );
}

export async function findFleetParticipantById(id: number): Promise<FleetParticipantRow | null> {
  return queryOne<FleetParticipantRow>(`SELECT * FROM bb.fleet_participants WHERE id = $1`, [id]);
}

export interface FleetParticipantWithFleetRow extends FleetParticipantRow {
  fc_character_id: string;
}

export async function findFleetParticipantWithFleet(
  id: number
): Promise<FleetParticipantWithFleetRow | null> {
  return queryOne<FleetParticipantWithFleetRow>(
    `SELECT fp.*, fc.main_character_id as fc_character_id
     FROM bb.fleet_participants fp
     JOIN bb.fleets f ON fp.fleet_id = f.id
     JOIN bb.fleet_commanders fc ON f.fc_id = fc.id
     WHERE fp.id = $1`,
    [id]
  );
}

export async function findFleetParticipantByCharacter(
  fleetId: number,
  characterId: string
): Promise<FleetParticipantRow | null> {
  return queryOne<FleetParticipantRow>(
    `SELECT * FROM bb.fleet_participants WHERE fleet_id = $1 AND character_id = $2`,
    [fleetId, characterId]
  );
}

export async function findFleetHunterById(
  hunterId: number,
  fleetId: number
): Promise<FleetParticipantRow | null> {
  return queryOne<FleetParticipantRow>(
    `SELECT * FROM bb.fleet_participants WHERE id = $1 AND fleet_id = $2`,
    [hunterId, fleetId]
  );
}

export interface CreateFleetParticipantData {
  fleet_id: number;
  character_id: string;
  character_name: string;
  role: string | null;
  added_by: string | null;
}

export async function createFleetParticipant(
  data: CreateFleetParticipantData
): Promise<FleetParticipantRow> {
  const result = await queryOne<FleetParticipantRow>(
    `INSERT INTO bb.fleet_participants (fleet_id, character_id, character_name, role, added_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [data.fleet_id, data.character_id, data.character_name, data.role, data.added_by]
  );

  if (!result) {
    throw new Error('Failed to create fleet participant');
  }

  return result;
}

export async function deleteFleetParticipant(id: number): Promise<void> {
  await query(`DELETE FROM bb.fleet_participants WHERE id = $1`, [id]);
}
