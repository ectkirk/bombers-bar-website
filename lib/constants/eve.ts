// Polarized Torpedo Launcher type ID
export const POLARIZED_TORPEDO_LAUNCHER_TYPE_ID = 34294;

// High slot flags for fitted modules
export const HIGH_SLOT_FLAGS = [28, 29, 30] as const;

// Strategic Cruiser group ID
export const STRATEGIC_CRUISER_GROUP_ID = 963;

// Valid fleet statuses
export const FLEET_STATUSES = ['scheduled', 'in_progress', 'completed', 'cancelled'] as const;
export type FleetStatus = (typeof FLEET_STATUSES)[number];
