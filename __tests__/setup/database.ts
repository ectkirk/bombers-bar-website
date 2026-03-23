import { queryRaw } from '@/lib/db';

/**
 * Cleans up test data from specified tables
 */
export async function cleanupTestData(tables: string[]): Promise<void> {
  for (const table of tables) {
    await queryRaw(`DELETE FROM bb.${table} WHERE 1=1`);
  }
}

/**
 * Resets specific tables by truncating them (respects FK order)
 */
export async function resetTables(): Promise<void> {
  const tablesToReset = [
    'fleet_kills',
    'fleet_participants',
    'fleet_type_doctrines',
    'fleets',
    'doctrines',
    'fleet_types',
    'fleet_commanders',
    'pending_mail_sends',
    'processed_mails',
    'srp_requests',
    'wallet_journal',
    'ban_list',
  ];

  for (const table of tablesToReset) {
    try {
      await queryRaw(`TRUNCATE TABLE bb.${table} CASCADE`);
    } catch {
      // Table might not exist in test DB, continue
    }
  }
}
