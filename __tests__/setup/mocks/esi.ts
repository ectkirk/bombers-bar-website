import { vi } from 'vitest';

export const mockESI = {
  getWalletJournal: vi.fn(),
  resolveNames: vi.fn().mockResolvedValue([]),
  getMailHeaders: vi.fn().mockResolvedValue([]),
  getMailContent: vi.fn().mockResolvedValue({ body: '' }),
  checkESIHealth: vi.fn().mockResolvedValue({ healthy: true, issues: [], warnings: [] }),
  getCharacterPublicInfo: vi.fn().mockResolvedValue(null),
  getKillmail: vi.fn().mockResolvedValue(null),
};

export function resetESIMocks(): void {
  Object.values(mockESI).forEach((mock) => {
    if (typeof mock.mockReset === 'function') {
      mock.mockReset();
    }
  });
}
