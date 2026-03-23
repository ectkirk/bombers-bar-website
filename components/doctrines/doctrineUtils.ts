import type { FittingImport } from '@/types';
import type { DoctrinePayload } from '@/types/api';

export const DOCTRINE_NAME_OPTIONS = [
  'Tech 1',
  'Tech 2',
  'Polarized',
  'Shield',
  'Armor',
  'Other',
] as const;

export function detectDoctrineType(fittingName: string): string {
  const upperName = fittingName.toUpperCase();
  if (upperName.includes('T1') || upperName.includes('TECH 1')) {
    return 'Tech 1';
  }
  if (upperName.includes('T2') || upperName.includes('TECH 2')) {
    return 'Tech 2';
  }
  if (upperName.includes('POLO') || upperName.includes('POLARIZED')) {
    return 'Polarized';
  }
  if (upperName.includes('SHIELD')) {
    return 'Shield';
  }
  if (upperName.includes('ARMOR')) {
    return 'Armor';
  }
  return '';
}

export function buildDoctrinePayload(
  fitting: FittingImport,
  doctrineName: string,
  notes: string | null = null
): DoctrinePayload {
  return {
    name: doctrineName,
    ship_type_id: fitting.ship_type_id,
    ship_name: fitting.ship_name,
    ship_group_id: fitting.ship_group_id,
    ship_group_name: fitting.ship_group_name,
    high_slots: fitting.high_slots,
    mid_slots: fitting.mid_slots,
    low_slots: fitting.low_slots,
    rig_slots: fitting.rig_slots,
    subsystem_slots: fitting.subsystem_slots || 0,
    high_slot_modules: fitting.high_slot_modules,
    mid_slot_modules: fitting.mid_slot_modules,
    low_slot_modules: fitting.low_slot_modules,
    rig_modules: fitting.rig_modules,
    subsystem_modules: fitting.subsystem_modules || [],
    drone_bay: fitting.drone_bay || [],
    cargo_items: fitting.cargo_items,
    notes,
  };
}

export function resolveDoctrineName(
  doctrineName: string,
  customDoctrineName?: string
): string {
  if (doctrineName === 'Other') {
    return customDoctrineName?.trim() || '';
  }
  return doctrineName;
}
