import { faker } from '@faker-js/faker';

interface WalletJournalCreateInput {
  id: bigint;
  division: number;
  amount: bigint | number;
  balance: bigint | number;
  date: Date;
  description: string;
  ref_type: string;
  first_party_id?: bigint | null;
  first_party_name?: string | null;
  second_party_id?: bigint | null;
  second_party_name?: string | null;
}

/**
 * Creates test wallet journal entry data
 */
export function createWalletJournalEntry(
  overrides: Partial<WalletJournalCreateInput> = {}
): WalletJournalCreateInput {
  const isWithdrawal = overrides.ref_type === 'corporation_account_withdrawal';

  return {
    id: faker.number.bigInt({ min: 1000000000n, max: 9999999999n }),
    division: faker.number.int({ min: 1, max: 7 }),
    amount: isWithdrawal
      ? -faker.number.bigInt({ min: 10000000n, max: 500000000n })
      : faker.number.bigInt({ min: 1000000n, max: 1000000000n }),
    balance: faker.number.bigInt({ min: 0n, max: 10000000000000n }),
    date: faker.date.recent({ days: 30 }),
    description: faker.lorem.sentence(),
    ref_type: faker.helpers.arrayElement([
      'corporation_account_withdrawal',
      'bounty_prizes',
      'player_donation',
      'market_transaction',
    ]),
    first_party_id: faker.number.bigInt({ min: 90000000n, max: 99999999n }),
    first_party_name: faker.person.fullName(),
    second_party_id: faker.number.bigInt({ min: 90000000n, max: 99999999n }),
    second_party_name: faker.person.fullName(),
    ...overrides,
  };
}

/**
 * Creates batch of wallet journal entries for a specific division
 */
export function createWalletJournalBatch(
  count: number,
  division: number = 4
): WalletJournalCreateInput[] {
  return Array.from({ length: count }, (_, i) =>
    createWalletJournalEntry({
      id: BigInt(1000000000 + i),
      division,
    })
  );
}
