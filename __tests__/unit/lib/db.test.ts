import { describe, it, expect } from 'vitest';
import { testConnection, countBans, countSrpRequests } from '@/__tests__/setup/db';

describe('Database Connection', () => {
  it('should connect to the database', async () => {
    const connected = await testConnection();
    expect(connected).toBe(true);
  });

  it('should query ban_list table', async () => {
    const count = await countBans();
    expect(typeof count).toBe('number');
  });

  it('should query srp_requests table', async () => {
    const count = await countSrpRequests();
    expect(typeof count).toBe('number');
  });
});
