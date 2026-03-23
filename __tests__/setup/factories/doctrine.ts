import { faker } from '@faker-js/faker';

interface DoctrineCreateInput {
  name: string;
  ship_type_id: bigint;
  ship_name: string;
  ship_group_id?: bigint | null;
  ship_group_name?: string | null;
  high_slots?: number | null;
  mid_slots?: number | null;
  low_slots?: number | null;
  rig_slots?: number | null;
  launcher_hardpoints?: number | null;
  turret_hardpoints?: number | null;
  cargo_capacity?: number | null;
  high_slot_modules?: unknown[];
  mid_slot_modules?: unknown[];
  low_slot_modules?: unknown[];
  rig_modules?: unknown[];
  cargo_items?: unknown[];
  is_active?: boolean | null;
  display_order?: number | null;
}

/**
 * Creates test doctrine data
 */
export function createDoctrine(overrides: Partial<DoctrineCreateInput> = {}): DoctrineCreateInput {
  return {
    name: `${faker.word.adjective()} ${faker.helpers.arrayElement(['Hound', 'Purifier', 'Nemesis', 'Manticore'])}`,
    ship_type_id: faker.number.bigInt({ min: 670n, max: 12032n }),
    ship_name: faker.helpers.arrayElement(['Hound', 'Purifier', 'Nemesis', 'Manticore']),
    ship_group_id: 830n,
    ship_group_name: 'Covert Ops',
    high_slots: 3,
    mid_slots: 4,
    low_slots: 2,
    rig_slots: 2,
    launcher_hardpoints: 3,
    turret_hardpoints: 0,
    cargo_capacity: 150,
    high_slot_modules: [],
    mid_slot_modules: [],
    low_slot_modules: [],
    rig_modules: [],
    cargo_items: [],
    is_active: true,
    display_order: 0,
    ...overrides,
  };
}

/**
 * Creates multiple test doctrines
 */
export function createDoctrines(count: number): DoctrineCreateInput[] {
  return Array.from({ length: count }, () => createDoctrine());
}
