import { describe, it, expect } from 'vitest';
import {
  isStrategicCruiser,
  countFilledSlots,
  calculateSlotCounts,
  parseModules,
} from '@/lib/fittingUtils';
import type { ModuleItem } from '@/types';

describe('Fitting Utilities', () => {
  describe('isStrategicCruiser', () => {
    it('should return true for Strategic Cruiser group name', () => {
      expect(isStrategicCruiser('Strategic Cruiser', null)).toBe(true);
    });

    it('should return true for Strategic Cruiser group id (963)', () => {
      expect(isStrategicCruiser(null, 963)).toBe(true);
    });

    it('should return true when both match', () => {
      expect(isStrategicCruiser('Strategic Cruiser', 963)).toBe(true);
    });

    it('should return false for other ship groups', () => {
      expect(isStrategicCruiser('Stealth Bomber', 834)).toBe(false);
    });

    it('should return false for null values', () => {
      expect(isStrategicCruiser(null, null)).toBe(false);
    });

    it('should return false for undefined values', () => {
      expect(isStrategicCruiser(undefined, undefined)).toBe(false);
    });
  });

  describe('countFilledSlots', () => {
    it('should count modules with type_id', () => {
      const modules: ModuleItem[] = [
        { type_id: 1234, name: 'Module 1' },
        { type_id: 5678, name: 'Module 2' },
        { type_id: 9012, name: 'Module 3' },
      ];
      expect(countFilledSlots(modules)).toBe(3);
    });

    it('should not count modules without type_id', () => {
      const modules: ModuleItem[] = [
        { type_id: 1234, name: 'Module 1' },
        { name: 'Empty slot' } as ModuleItem,
        { type_id: 5678, name: 'Module 2' },
      ];
      expect(countFilledSlots(modules)).toBe(2);
    });

    it('should return 0 for empty array', () => {
      expect(countFilledSlots([])).toBe(0);
    });

    it('should return 0 for null', () => {
      expect(countFilledSlots(null)).toBe(0);
    });

    it('should return 0 for undefined', () => {
      expect(countFilledSlots(undefined)).toBe(0);
    });

    it('should parse JSON string input', () => {
      const modules = JSON.stringify([
        { type_id: 1234, name: 'Module 1' },
        { type_id: 5678, name: 'Module 2' },
      ]);
      expect(countFilledSlots(modules)).toBe(2);
    });

    it('should handle null values in array', () => {
      const modules = [null, { type_id: 1234, name: 'Module 1' }, null] as unknown as ModuleItem[];
      expect(countFilledSlots(modules)).toBe(1);
    });
  });

  describe('calculateSlotCounts', () => {
    const baseStats = {
      high: 6,
      mid: 4,
      low: 3,
      subsystem: 0,
    };

    const mockModules = (count: number): ModuleItem[] =>
      Array.from({ length: count }, (_, i) => ({
        type_id: 1000 + i,
        name: `Module ${i + 1}`,
      }));

    it('should return base stats for non-T3 ships', () => {
      const result = calculateSlotCounts(
        baseStats.high,
        baseStats.mid,
        baseStats.low,
        baseStats.subsystem,
        mockModules(3),
        mockModules(2),
        mockModules(1),
        [],
        'Stealth Bomber',
        834
      );

      expect(result).toEqual({
        highSlots: 6,
        midSlots: 4,
        lowSlots: 3,
        subsystemSlots: 0,
      });
    });

    it('should count actual modules for Strategic Cruiser by name', () => {
      const result = calculateSlotCounts(
        0,
        0,
        0,
        0,
        mockModules(5),
        mockModules(4),
        mockModules(3),
        mockModules(4),
        'Strategic Cruiser',
        null
      );

      expect(result).toEqual({
        highSlots: 5,
        midSlots: 4,
        lowSlots: 3,
        subsystemSlots: 4,
      });
    });

    it('should count actual modules for Strategic Cruiser by group id', () => {
      const result = calculateSlotCounts(
        0,
        0,
        0,
        0,
        mockModules(6),
        mockModules(5),
        mockModules(4),
        mockModules(4),
        null,
        963
      );

      expect(result).toEqual({
        highSlots: 6,
        midSlots: 5,
        lowSlots: 4,
        subsystemSlots: 4,
      });
    });

    it('should cap subsystem slots at 4 for T3 cruisers', () => {
      const result = calculateSlotCounts(
        0,
        0,
        0,
        0,
        mockModules(5),
        mockModules(4),
        mockModules(3),
        mockModules(10),
        'Strategic Cruiser',
        963
      );

      expect(result.subsystemSlots).toBe(4);
    });

    it('should handle null module arrays for T3', () => {
      const result = calculateSlotCounts(
        0,
        0,
        0,
        0,
        null,
        null,
        null,
        null,
        'Strategic Cruiser',
        963
      );

      expect(result).toEqual({
        highSlots: 0,
        midSlots: 0,
        lowSlots: 0,
        subsystemSlots: 0,
      });
    });

    it('should handle JSON string modules for T3', () => {
      const result = calculateSlotCounts(
        0,
        0,
        0,
        0,
        JSON.stringify(mockModules(3)),
        JSON.stringify(mockModules(2)),
        JSON.stringify(mockModules(1)),
        JSON.stringify(mockModules(4)),
        'Strategic Cruiser',
        963
      );

      expect(result).toEqual({
        highSlots: 3,
        midSlots: 2,
        lowSlots: 1,
        subsystemSlots: 4,
      });
    });
  });

  describe('parseModules', () => {
    it('should return array as-is', () => {
      const modules: ModuleItem[] = [{ type_id: 1234, name: 'Module 1' }];
      expect(parseModules(modules)).toEqual(modules);
    });

    it('should parse JSON string', () => {
      const modules: ModuleItem[] = [{ type_id: 1234, name: 'Module 1' }];
      expect(parseModules(JSON.stringify(modules))).toEqual(modules);
    });

    it('should return empty array for null', () => {
      expect(parseModules(null)).toEqual([]);
    });

    it('should return empty array for undefined', () => {
      expect(parseModules(undefined)).toEqual([]);
    });

    it('should return empty array for invalid JSON', () => {
      expect(parseModules('not valid json')).toEqual([]);
    });

    it('should return empty array for empty string', () => {
      expect(parseModules('')).toEqual([]);
    });

    it('should handle empty array JSON string', () => {
      expect(parseModules('[]')).toEqual([]);
    });
  });
});
