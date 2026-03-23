import { queryRaw } from '../db';

export async function testConnection(): Promise<boolean> {
  try {
    await queryRaw('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export async function clearIdleConnections(): Promise<void> {
  await queryRaw(
    `SELECT pg_terminate_backend(pid)
     FROM pg_stat_activity
     WHERE state = 'idle'
       AND pid != pg_backend_pid()`
  );
}
