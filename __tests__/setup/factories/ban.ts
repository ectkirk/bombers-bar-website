import { faker } from '@faker-js/faker';

interface BanCreateInput {
  name: string;
  esi_id?: bigint | null;
  type: string;
  bb_banned?: boolean | null;
  xup_banned?: boolean | null;
  hk_banned?: boolean | null;
  banned_by?: string | null;
  reason?: string | null;
  ban_date?: Date | null;
}

/**
 * Creates test ban list entry data
 */
export function createBan(overrides: Partial<BanCreateInput> = {}): BanCreateInput {
  return {
    name: faker.person.fullName(),
    esi_id: faker.number.bigInt({ min: 90000000n, max: 99999999n }),
    type: faker.helpers.arrayElement(['Character', 'Corp', 'Alliance']),
    bb_banned: faker.datatype.boolean(),
    xup_banned: faker.datatype.boolean(),
    hk_banned: faker.datatype.boolean(),
    banned_by: faker.person.fullName(),
    reason: faker.lorem.sentence(),
    ban_date: faker.date.past(),
    ...overrides,
  };
}

/**
 * Creates multiple test bans
 */
export function createBans(count: number): BanCreateInput[] {
  return Array.from({ length: count }, () => createBan());
}
