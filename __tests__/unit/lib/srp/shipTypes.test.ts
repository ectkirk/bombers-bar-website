import { describe, it, expect } from 'vitest';
import {
  isApprovedShip,
  getPayoutAmount,
  getShipInfo,
  getShipsByGroup,
} from '@/lib/srp/shipTypes';
import type { ShipsMap } from '@/types/srp';

describe('SRP Ship Types - Pure Functions', () => {
  const createTestShipsMap = (): ShipsMap => ({
    12034: {
      type_id: 12034,
      name: 'Hound',
      group_id: 834,
      group_name: 'Stealth Bomber',
      payout: 40000000,
      polarized_payout: 70000000,
      fc_discretion: false,
      notes: null,
    },
    12032: {
      type_id: 12032,
      name: 'Manticore',
      group_id: 834,
      group_name: 'Stealth Bomber',
      payout: 40000000,
      polarized_payout: 70000000,
      fc_discretion: false,
      notes: null,
    },
    29990: {
      type_id: 29990,
      name: 'Loki',
      group_id: 963,
      group_name: 'Strategic Cruiser',
      payout: 500000000,
      polarized_payout: null,
      fc_discretion: true,
      notes: 'Hunters/Links Only',
    },
    11969: {
      type_id: 11969,
      name: 'Purifier',
      group_id: 834,
      group_name: 'Stealth Bomber',
      payout: 40000000,
      polarized_payout: 70000000,
      fc_discretion: false,
      notes: null,
    },
  });

  describe('isApprovedShip', () => {
    it('should return true for approved ship', () => {
      const ships = createTestShipsMap();
      expect(isApprovedShip(12034, ships)).toBe(true);
    });

    it('should return false for unapproved ship', () => {
      const ships = createTestShipsMap();
      expect(isApprovedShip(99999, ships)).toBe(false);
    });

    it('should return false for empty ships map', () => {
      expect(isApprovedShip(12034, {})).toBe(false);
    });

    it('should handle zero as type ID', () => {
      const ships = createTestShipsMap();
      expect(isApprovedShip(0, ships)).toBe(false);
    });
  });

  describe('getPayoutAmount', () => {
    it('should return base payout for non-polarized fit', () => {
      const ships = createTestShipsMap();
      expect(getPayoutAmount(12034, ships, false)).toBe(40000000);
    });

    it('should return polarized payout for polarized fit', () => {
      const ships = createTestShipsMap();
      expect(getPayoutAmount(12034, ships, true)).toBe(70000000);
    });

    it('should return base payout if no polarized payout defined', () => {
      const ships = createTestShipsMap();
      expect(getPayoutAmount(29990, ships, true)).toBe(500000000);
    });

    it('should return null for unapproved ship', () => {
      const ships = createTestShipsMap();
      expect(getPayoutAmount(99999, ships, false)).toBeNull();
    });

    it('should default isPolarized to false', () => {
      const ships = createTestShipsMap();
      expect(getPayoutAmount(12034, ships)).toBe(40000000);
    });
  });

  describe('getShipInfo', () => {
    it('should return full ship info for approved ship', () => {
      const ships = createTestShipsMap();
      const info = getShipInfo(12034, ships);

      expect(info).not.toBeNull();
      expect(info?.type_id).toBe(12034);
      expect(info?.name).toBe('Hound');
      expect(info?.group_name).toBe('Stealth Bomber');
      expect(info?.payout).toBe(40000000);
      expect(info?.polarized_payout).toBe(70000000);
      expect(info?.fc_discretion).toBe(false);
    });

    it('should return ship with fc_discretion flag', () => {
      const ships = createTestShipsMap();
      const info = getShipInfo(29990, ships);

      expect(info?.fc_discretion).toBe(true);
      expect(info?.notes).toBe('Hunters/Links Only');
    });

    it('should return null for unapproved ship', () => {
      const ships = createTestShipsMap();
      expect(getShipInfo(99999, ships)).toBeNull();
    });

    it('should return null for empty ships map', () => {
      expect(getShipInfo(12034, {})).toBeNull();
    });
  });

  describe('getShipsByGroup', () => {
    it('should group ships by group_name', () => {
      const ships = createTestShipsMap();
      const grouped = getShipsByGroup(ships);

      expect(Object.keys(grouped)).toContain('Stealth Bomber');
      expect(Object.keys(grouped)).toContain('Strategic Cruiser');
    });

    it('should include all bombers in Stealth Bomber group', () => {
      const ships = createTestShipsMap();
      const grouped = getShipsByGroup(ships);

      expect(grouped['Stealth Bomber']).toHaveLength(3);
      expect(grouped['Stealth Bomber'].map((s) => s.name)).toContain('Hound');
      expect(grouped['Stealth Bomber'].map((s) => s.name)).toContain('Manticore');
      expect(grouped['Stealth Bomber'].map((s) => s.name)).toContain('Purifier');
    });

    it('should include ship with notes', () => {
      const ships = createTestShipsMap();
      const grouped = getShipsByGroup(ships);

      const loki = grouped['Strategic Cruiser'].find((s) => s.name === 'Loki');
      expect(loki?.notes).toBe('Hunters/Links Only');
    });

    it('should return empty object for empty ships map', () => {
      const grouped = getShipsByGroup({});
      expect(grouped).toEqual({});
    });

    it('should only include type_id, name, and notes in grouped output', () => {
      const ships = createTestShipsMap();
      const grouped = getShipsByGroup(ships);

      const hound = grouped['Stealth Bomber'].find((s) => s.name === 'Hound');
      expect(hound).toEqual({
        type_id: 12034,
        name: 'Hound',
        notes: null,
      });
    });
  });
});
