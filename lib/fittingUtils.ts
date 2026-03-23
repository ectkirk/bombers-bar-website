import type { ModuleItem } from '@/types';
import { STRATEGIC_CRUISER_GROUP_ID } from '@/lib/constants/eve';

export function isStrategicCruiser(
  shipGroupName?: string | null,
  shipGroupId?: number | null
): boolean {
  return shipGroupName === 'Strategic Cruiser' || shipGroupId === STRATEGIC_CRUISER_GROUP_ID;
}

export function countFilledSlots(modules: ModuleItem[] | string | undefined | null): number {
  if (!modules) return 0;
  const parsed = typeof modules === 'string' ? JSON.parse(modules) : modules;
  return (parsed || []).filter((m: ModuleItem) => m && m.type_id).length;
}

export function calculateSlotCounts(
  baseHighSlots: number,
  baseMidSlots: number,
  baseLowSlots: number,
  baseSubsystemSlots: number,
  highSlotModules: ModuleItem[] | string | undefined | null,
  midSlotModules: ModuleItem[] | string | undefined | null,
  lowSlotModules: ModuleItem[] | string | undefined | null,
  subsystemModules: ModuleItem[] | string | undefined | null,
  shipGroupName?: string | null,
  shipGroupId?: number | null
) {
  const isT3 = isStrategicCruiser(shipGroupName, shipGroupId);

  if (isT3) {
    // For Strategic Cruisers, count actual fitted modules
    return {
      highSlots: countFilledSlots(highSlotModules),
      midSlots: countFilledSlots(midSlotModules),
      lowSlots: countFilledSlots(lowSlotModules),
      subsystemSlots: Math.min(4, countFilledSlots(subsystemModules)), // T3 cruisers have max 4 subsystems
    };
  }

  // For regular ships, use base stats
  return {
    highSlots: baseHighSlots,
    midSlots: baseMidSlots,
    lowSlots: baseLowSlots,
    subsystemSlots: baseSubsystemSlots,
  };
}

export function parseModules(modules: ModuleItem[] | string | undefined | null): ModuleItem[] {
  if (!modules) return [];
  if (typeof modules === 'string') {
    try {
      return JSON.parse(modules);
    } catch {
      return [];
    }
  }
  return modules;
}
