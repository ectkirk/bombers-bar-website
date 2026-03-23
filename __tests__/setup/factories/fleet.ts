import { faker } from '@faker-js/faker';

interface FleetCommanderCreateInput {
  status?: string;
  rank: string;
  main_character_id: bigint;
  main_character_name: string;
  bb_corp_alt_id?: bigint | null;
  bb_corp_alt_name?: string | null;
  additional_alts?: unknown[];
  notes?: string | null;
  access_level?: string | null;
}

interface FleetTypeCreateInput {
  name: string;
  description?: string | null;
  is_active?: boolean | null;
  display_order?: number | null;
}

interface FleetCreateInput {
  scheduled_at: Date;
  timezone?: string | null;
  duration_minutes?: number | null;
  fleet_type_id: number;
  fc_id: number;
  title?: string | null;
  description?: string | null;
  staging_system?: string | null;
  comms_channel?: string | null;
  status?: string | null;
}

/**
 * Creates test fleet commander data
 */
export function createFleetCommander(
  overrides: Partial<FleetCommanderCreateInput> = {}
): FleetCommanderCreateInput {
  return {
    status: 'active',
    rank: faker.helpers.arrayElement(['SFC', 'JFC', 'FC', 'Support']),
    main_character_id: faker.number.bigInt({ min: 90000000n, max: 99999999n }),
    main_character_name: faker.person.fullName(),
    access_level: faker.helpers.arrayElement(['FC', 'OBomberCare', 'Council', null]),
    ...overrides,
  };
}

/**
 * Creates test fleet type data
 */
export function createFleetType(
  overrides: Partial<FleetTypeCreateInput> = {}
): FleetTypeCreateInput {
  return {
    name: faker.helpers.arrayElement(['Bomber Fleet', 'Blops Drop', 'Roam', 'Training']),
    description: faker.lorem.sentence(),
    is_active: true,
    display_order: faker.number.int({ min: 0, max: 10 }),
    ...overrides,
  };
}

/**
 * Creates test fleet data
 */
export function createFleet(
  fleetTypeId: number,
  fcId: number,
  overrides: Partial<FleetCreateInput> = {}
): FleetCreateInput {
  return {
    scheduled_at: faker.date.future(),
    timezone: 'UTC',
    duration_minutes: 120,
    fleet_type_id: fleetTypeId,
    fc_id: fcId,
    title: faker.lorem.words(3),
    description: faker.lorem.sentence(),
    staging_system: faker.helpers.arrayElement(['Jita', 'Amarr', 'Dodixie', 'Rens']),
    comms_channel: 'Bombers Bar',
    status: 'scheduled',
    ...overrides,
  };
}
