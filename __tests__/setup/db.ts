/**
 * Database test utilities
 *
 * Provides direct database access for test setup and teardown.
 */

import { query, queryRaw } from '@/lib/db';

export async function deleteTestBans(namePrefix: string): Promise<void> {
  await queryRaw(`DELETE FROM bb.ban_list WHERE name LIKE $1`, [`${namePrefix}%`]);
}

export async function deleteTestPendingMails(recipientId: number): Promise<void> {
  await queryRaw(`DELETE FROM bb.pending_mail_sends WHERE recipient_character_id = $1`, [
    BigInt(recipientId),
  ]);
}

export async function findPendingMailById(id: number): Promise<{
  id: number;
  mail_type: string;
  attempts: number | null;
  last_error: string | null;
} | null> {
  const rows = await query<{
    id: number;
    mail_type: string;
    attempts: number | null;
    last_error: string | null;
  }>(`SELECT id, mail_type, attempts, last_error FROM bb.pending_mail_sends WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function findBanByName(name: string): Promise<{ name: string } | null> {
  const rows = await query<{ name: string }>(
    `SELECT name FROM bb.ban_list WHERE LOWER(name) = LOWER($1)`,
    [name]
  );
  return rows[0] ?? null;
}

export async function createTestFC(characterId: number, name: string): Promise<void> {
  await queryRaw(`DELETE FROM bb.fleet_commanders WHERE main_character_id = $1`, [characterId]);
  await queryRaw(
    `INSERT INTO bb.fleet_commanders (main_character_id, main_character_name, rank, access_level, status)
     VALUES ($1, $2, 'Junior FC', 'FC', 'Active')`,
    [characterId, name]
  );
}

export async function deleteTestFC(characterId: number): Promise<void> {
  await queryRaw(`DELETE FROM bb.fleet_commanders WHERE main_character_id = $1`, [characterId]);
}

export async function testConnection(): Promise<boolean> {
  try {
    const rows = await query<{ test: number }>(`SELECT 1 as test`);
    return rows.length > 0;
  } catch {
    return false;
  }
}

export async function countBans(): Promise<number> {
  const rows = await query<{ count: string }>(`SELECT COUNT(*)::text as count FROM bb.ban_list`);
  return parseInt(rows[0]?.count ?? '0');
}

export async function countSrpRequests(): Promise<number> {
  const rows = await query<{ count: string }>(
    `SELECT COUNT(*)::text as count FROM bb.srp_requests`
  );
  return parseInt(rows[0]?.count ?? '0');
}
