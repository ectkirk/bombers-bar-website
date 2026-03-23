export const FLEET_ROLES = [
  { value: 'Hunter', label: 'Hunter' },
  { value: 'BLOPS', label: 'BLOPS' },
  { value: 'Roller', label: 'Roller' },
  { value: 'Fuel/Loot Truck', label: 'Fuel/Loot Truck' },
  { value: 'Recon', label: 'Recon' },
  { value: 'Links', label: 'Links' },
  { value: 'Joker', label: 'Joker (anything)' },
] as const;

export type FleetRole = (typeof FLEET_ROLES)[number]['value'];

export const FLEET_ROLE_VALUES = FLEET_ROLES.map((r) => r.value);
