import { faker } from '@faker-js/faker';

interface SRPRequestCreateInput {
  character_id: bigint;
  character_name: string;
  corporation_id?: bigint | null;
  corporation_name?: string | null;
  killmail_id?: bigint | null;
  killmail_hash: string;
  killmail_time: Date;
  ship_type_id?: number | null;
  ship_name?: string | null;
  base_payout_amount: bigint;
  final_payout_amount: bigint;
  status?: string;
  submitted_at?: Date | null;
}

/**
 * Creates test SRP request data
 */
export function createSRPRequest(
  overrides: Partial<SRPRequestCreateInput> = {}
): SRPRequestCreateInput {
  return {
    character_id: faker.number.bigInt({ min: 90000000n, max: 99999999n }),
    character_name: faker.person.fullName(),
    corporation_id: faker.number.bigInt({ min: 98000000n, max: 98999999n }),
    corporation_name: faker.company.name(),
    killmail_id: faker.number.bigInt({ min: 100000000n, max: 999999999n }),
    killmail_hash: faker.string.alphanumeric(40),
    killmail_time: faker.date.recent({ days: 30 }),
    ship_type_id: faker.helpers.arrayElement([670, 11978, 12017, 12032]),
    ship_name: faker.helpers.arrayElement(['Hound', 'Purifier', 'Nemesis', 'Manticore']),
    base_payout_amount: 50000000n,
    final_payout_amount: 50000000n,
    status: 'pending',
    submitted_at: new Date(),
    ...overrides,
  };
}

/**
 * Creates multiple test SRP requests
 */
export function createSRPRequests(count: number): SRPRequestCreateInput[] {
  return Array.from({ length: count }, () => createSRPRequest());
}
