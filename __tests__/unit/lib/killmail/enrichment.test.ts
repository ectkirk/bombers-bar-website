import { describe, it, expect } from 'vitest';
import { extractDroppedItems } from '@/lib/killmail/enrichment';
import type { ESIKillmailShared, ESIKillmailItemShared } from '@/types';

describe('Killmail Enrichment - Pure Functions', () => {
  describe('extractDroppedItems', () => {
    const createMockKillmail = (items: ESIKillmailItemShared[] = []): ESIKillmailShared => ({
      killmail_id: 131196380,
      killmail_time: '2024-01-15T12:00:00Z',
      solar_system_id: 30001446,
      victim: {
        character_id: 12345678,
        corporation_id: 98000001,
        ship_type_id: 11969,
        damage_taken: 5000,
        items,
      },
      attackers: [],
    });

    it('should extract items with quantity_dropped > 0', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: 3841, flag: 19, singleton: 0, quantity_dropped: 1 },
        { item_type_id: 35657, flag: 21, singleton: 0, quantity_dropped: 5 },
      ];
      const killmail = createMockKillmail(items);

      const result = extractDroppedItems(killmail);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        item_type_id: 3841,
        quantity_dropped: 1,
        flag: 19,
      });
      expect(result[1]).toEqual({
        item_type_id: 35657,
        quantity_dropped: 5,
        flag: 21,
      });
    });

    it('should filter out items with no quantity_dropped', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: 3841, flag: 19, singleton: 0, quantity_destroyed: 1 },
        { item_type_id: 35657, flag: 21, singleton: 0, quantity_dropped: 1 },
      ];
      const killmail = createMockKillmail(items);

      const result = extractDroppedItems(killmail);

      expect(result).toHaveLength(1);
      expect(result[0].item_type_id).toBe(35657);
    });

    it('should filter out items with quantity_dropped = 0', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: 3841, flag: 19, singleton: 0, quantity_dropped: 0 },
        { item_type_id: 35657, flag: 21, singleton: 0, quantity_dropped: 1 },
      ];
      const killmail = createMockKillmail(items);

      const result = extractDroppedItems(killmail);

      expect(result).toHaveLength(1);
      expect(result[0].item_type_id).toBe(35657);
    });

    it('should return empty array for killmail with no items', () => {
      const killmail = createMockKillmail([]);

      const result = extractDroppedItems(killmail);

      expect(result).toEqual([]);
    });

    it('should return empty array for killmail with no victim', () => {
      const killmail = {
        killmail_id: 131196380,
        killmail_time: '2024-01-15T12:00:00Z',
        solar_system_id: 30001446,
        attackers: [],
      } as ESIKillmailShared;

      const result = extractDroppedItems(killmail);

      expect(result).toEqual([]);
    });

    it('should return empty array for killmail with undefined items', () => {
      const killmail = createMockKillmail();
      killmail.victim.items = undefined;

      const result = extractDroppedItems(killmail);

      expect(result).toEqual([]);
    });

    it('should handle items with both destroyed and dropped quantities', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: 3841, flag: 19, singleton: 0, quantity_destroyed: 5, quantity_dropped: 3 },
      ];
      const killmail = createMockKillmail(items);

      const result = extractDroppedItems(killmail);

      expect(result).toHaveLength(1);
      expect(result[0].quantity_dropped).toBe(3);
    });

    it('should preserve all item flags', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: 1, flag: 5, singleton: 0, quantity_dropped: 1 },
        { item_type_id: 2, flag: 27, singleton: 0, quantity_dropped: 1 },
        { item_type_id: 3, flag: 28, singleton: 0, quantity_dropped: 1 },
        { item_type_id: 4, flag: 87, singleton: 0, quantity_dropped: 1 },
      ];
      const killmail = createMockKillmail(items);

      const result = extractDroppedItems(killmail);

      expect(result.map((i) => i.flag)).toEqual([5, 27, 28, 87]);
    });

    it('should handle large quantities', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: 3841, flag: 5, singleton: 0, quantity_dropped: 1000000 },
      ];
      const killmail = createMockKillmail(items);

      const result = extractDroppedItems(killmail);

      expect(result[0].quantity_dropped).toBe(1000000);
    });
  });

});
