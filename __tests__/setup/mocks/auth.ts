import { vi } from 'vitest';

interface MockSession {
  character_id: number;
  character_name: string;
  roles: string[];
}

/**
 * Creates a mock session for testing
 */
export function createMockSession(overrides: Partial<MockSession> = {}): MockSession {
  return {
    character_id: 123456789,
    character_name: 'Test Character',
    roles: ['admin'],
    ...overrides,
  };
}

export const mockAuth = {
  verifyAuth: vi.fn().mockResolvedValue(createMockSession()),
  getServerSession: vi.fn().mockResolvedValue(createMockSession()),
  canManage: vi.fn().mockReturnValue(true),
  isAuthorizedRole: vi.fn().mockReturnValue(true),
};

export function resetAuthMocks(): void {
  mockAuth.verifyAuth.mockReset().mockResolvedValue(createMockSession());
  mockAuth.getServerSession.mockReset().mockResolvedValue(createMockSession());
  mockAuth.canManage.mockReset().mockReturnValue(true);
  mockAuth.isAuthorizedRole.mockReset().mockReturnValue(true);
}
