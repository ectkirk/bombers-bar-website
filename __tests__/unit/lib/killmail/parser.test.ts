import { describe, it, expect } from 'vitest';
import {
  extractKillmailId,
  extractKillReportLink,
  parseKillmail,
  hasPolarizedWeapons,
  enrichProximityWithFCs,
} from '@/lib/killmail/parser';
import type { ESIKillmailShared, ESIKillmailItemShared, FCInfo, ProximityData } from '@/types';

describe('Killmail Parser - Pure Functions', () => {
  describe('extractKillmailId', () => {
    it('should extract killmail ID from standard zkillboard URL', () => {
      const result = extractKillmailId('https://zkillboard.com/kill/131006011/');
      expect(result).toBe(131006011);
    });

    it('should extract killmail ID from zkillboard URL without trailing slash', () => {
      const result = extractKillmailId('https://zkillboard.com/kill/131006011');
      expect(result).toBe(131006011);
    });

    it('should extract killmail ID from URL without https://', () => {
      const result = extractKillmailId('zkillboard.com/kill/131006011/');
      expect(result).toBe(131006011);
    });

    it('should extract killmail ID from text containing URL', () => {
      const result = extractKillmailId(
        'Check out this kill: https://zkillboard.com/kill/131006011/ - amazing!'
      );
      expect(result).toBe(131006011);
    });

    it('should be case insensitive', () => {
      const result = extractKillmailId('ZKILLBOARD.COM/KILL/131006011/');
      expect(result).toBe(131006011);
    });

    it('should return null for invalid URLs', () => {
      expect(extractKillmailId('https://google.com')).toBeNull();
      expect(extractKillmailId('no url here')).toBeNull();
      expect(extractKillmailId('')).toBeNull();
    });

    it('should return null for zkillboard URL without kill ID', () => {
      expect(extractKillmailId('https://zkillboard.com/character/123/')).toBeNull();
      expect(extractKillmailId('https://zkillboard.com/kill/')).toBeNull();
    });

    it('should extract first killmail ID when multiple are present', () => {
      const result = extractKillmailId(
        'https://zkillboard.com/kill/111/ and https://zkillboard.com/kill/222/'
      );
      expect(result).toBe(111);
    });
  });

  describe('extractKillReportLink', () => {
    it('should extract killmail ID and hash from EVE in-game kill link', () => {
      const text =
        '<url=killReport:130838826:4b7930e8b8f7077b6a2999f3127a83061b62400b>Kill: Isarra Vess (Nemesis)</url>';
      const result = extractKillReportLink(text);

      expect(result).not.toBeNull();
      expect(result?.killmailId).toBe(130838826);
      expect(result?.hash).toBe('4b7930e8b8f7077b6a2999f3127a83061b62400b');
    });

    it('should be case insensitive for hash', () => {
      const text =
        '<url=killReport:130838826:4B7930E8B8F7077B6A2999F3127A83061B62400B>Kill: Test</url>';
      const result = extractKillReportLink(text);

      expect(result).not.toBeNull();
      expect(result?.hash).toBe('4B7930E8B8F7077B6A2999F3127A83061B62400B');
    });

    it('should extract from text containing other content', () => {
      const text =
        'Here is my loss: <url=killReport:12345678:abcdef1234567890abcdef1234567890abcdef12>Kill: Pilot (Ship)</url> please reimburse';
      const result = extractKillReportLink(text);

      expect(result).not.toBeNull();
      expect(result?.killmailId).toBe(12345678);
      expect(result?.hash).toBe('abcdef1234567890abcdef1234567890abcdef12');
    });

    it('should return null for invalid formats', () => {
      expect(extractKillReportLink('no kill report here')).toBeNull();
      expect(extractKillReportLink('')).toBeNull();
      expect(extractKillReportLink('killReport:123:short')).toBeNull();
      expect(extractKillReportLink('killReport:abc:4b7930e8b8f7077b6a2999f3127a83061b62400b')).toBeNull();
    });

    it('should return null for incomplete hash (less than 40 chars)', () => {
      const text = '<url=killReport:130838826:4b7930e8b8f7077b6a2999f3127a83061b6240>Kill: Test</url>';
      const result = extractKillReportLink(text);
      expect(result).toBeNull();
    });
  });

  describe('parseKillmail', () => {
    const createMockKillmail = (overrides: Partial<ESIKillmailShared> = {}): ESIKillmailShared => ({
      killmail_id: 131006011,
      killmail_time: '2024-01-15T12:00:00Z',
      solar_system_id: 30000142,
      victim: {
        character_id: 12345678,
        corporation_id: 98000001,
        alliance_id: 99000001,
        ship_type_id: 624,
        damage_taken: 5000,
        items: [],
      },
      attackers: [
        {
          character_id: 87654321,
          corporation_id: 98000002,
          damage_done: 5000,
          final_blow: true,
          security_status: -5.0,
        },
      ],
      ...overrides,
    });

    it('should parse a complete killmail', () => {
      const killmail = createMockKillmail();
      const result = parseKillmail(killmail);

      expect(result.killmail_id).toBe(131006011);
      expect(result.killmail_time).toBe('2024-01-15T12:00:00Z');
      expect(result.victim_character_id).toBe(12345678);
      expect(result.victim_corporation_id).toBe(98000001);
      expect(result.victim_alliance_id).toBe(99000001);
      expect(result.victim_ship_type_id).toBe(624);
      expect(result.damage_taken).toBe(5000);
      expect(result.solar_system_id).toBe(30000142);
      expect(result.attackers_count).toBe(1);
    });

    it('should handle missing optional fields', () => {
      const killmail = createMockKillmail({
        victim: {
          corporation_id: 98000001,
          ship_type_id: 624,
          damage_taken: 5000,
        },
      });
      const result = parseKillmail(killmail);

      expect(result.victim_character_id).toBe(0);
      expect(result.victim_alliance_id).toBeNull();
      expect(result.items).toEqual([]);
    });

    it('should handle killmail with no attackers', () => {
      const killmail = createMockKillmail({ attackers: [] });
      const result = parseKillmail(killmail);

      expect(result.attackers_count).toBe(0);
    });

    it('should handle killmail with undefined attackers', () => {
      const killmail = createMockKillmail();
      // @ts-expect-error Testing undefined attackers
      killmail.attackers = undefined;
      const result = parseKillmail(killmail);

      expect(result.attackers_count).toBe(0);
    });

    it('should include items from victim', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: 3841, flag: 27, singleton: 0, quantity_destroyed: 1 },
        { item_type_id: 35657, flag: 28, singleton: 0, quantity_dropped: 1 },
      ];
      const killmail = createMockKillmail({
        victim: {
          character_id: 12345678,
          corporation_id: 98000001,
          ship_type_id: 624,
          damage_taken: 5000,
          items,
        },
      });
      const result = parseKillmail(killmail);

      expect(result.items).toHaveLength(2);
      expect(result.items[0].item_type_id).toBe(3841);
    });

    it('should throw error for null killmail', () => {
      // @ts-expect-error Testing null input
      expect(() => parseKillmail(null)).toThrow('Killmail data is null or undefined');
    });

    it('should throw error for undefined killmail', () => {
      // @ts-expect-error Testing undefined input
      expect(() => parseKillmail(undefined)).toThrow('Killmail data is null or undefined');
    });

    it('should throw error for killmail without victim', () => {
      const killmail = { killmail_id: 123 } as ESIKillmailShared;
      expect(() => parseKillmail(killmail)).toThrow('Killmail missing victim data');
    });
  });

  describe('hasPolarizedWeapons', () => {
    const POLARIZED_TORPEDO_LAUNCHER = 34294;

    it('should detect full polarized fit (3 launchers in high slots)', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 28, singleton: 0 },
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 29, singleton: 0 },
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 30, singleton: 0 },
      ];

      const result = hasPolarizedWeapons(items);

      expect(result.is_polarized).toBe(true);
      expect(result.count).toBe(3);
      expect(result.warning).toBeNull();
    });

    it('should detect partial polarized fit with warning', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 28, singleton: 0 },
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 29, singleton: 0 },
      ];

      const result = hasPolarizedWeapons(items);

      expect(result.is_polarized).toBe(true);
      expect(result.count).toBe(2);
      expect(result.warning).toBe('Only 2 polarized launcher(s) fitted (expected 3 for full polarized fit)');
    });

    it('should detect single polarized launcher with warning', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 28, singleton: 0 },
      ];

      const result = hasPolarizedWeapons(items);

      expect(result.is_polarized).toBe(true);
      expect(result.count).toBe(1);
      expect(result.warning).toBe('Only 1 polarized launcher(s) fitted (expected 3 for full polarized fit)');
    });

    it('should not count polarized launchers in non-high slots', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 5, singleton: 0 },
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 87, singleton: 0 },
      ];

      const result = hasPolarizedWeapons(items);

      expect(result.is_polarized).toBe(false);
      expect(result.count).toBe(0);
    });

    it('should return false for non-polarized fit', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: 3170, flag: 28, singleton: 0 },
        { item_type_id: 3170, flag: 29, singleton: 0 },
        { item_type_id: 3170, flag: 30, singleton: 0 },
      ];

      const result = hasPolarizedWeapons(items);

      expect(result.is_polarized).toBe(false);
      expect(result.count).toBe(0);
      expect(result.warning).toBeNull();
    });

    it('should handle empty items array', () => {
      const result = hasPolarizedWeapons([]);

      expect(result.is_polarized).toBe(false);
      expect(result.count).toBe(0);
      expect(result.warning).toBeNull();
    });

    it('should handle null items', () => {
      // @ts-expect-error Testing null input
      const result = hasPolarizedWeapons(null);

      expect(result.is_polarized).toBe(false);
      expect(result.count).toBe(0);
    });

    it('should handle undefined items', () => {
      // @ts-expect-error Testing undefined input
      const result = hasPolarizedWeapons(undefined);

      expect(result.is_polarized).toBe(false);
      expect(result.count).toBe(0);
    });

    it('should handle mixed fit with some polarized launchers', () => {
      const items: ESIKillmailItemShared[] = [
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 28, singleton: 0 },
        { item_type_id: 3170, flag: 29, singleton: 0 },
        { item_type_id: POLARIZED_TORPEDO_LAUNCHER, flag: 30, singleton: 0 },
      ];

      const result = hasPolarizedWeapons(items);

      expect(result.is_polarized).toBe(true);
      expect(result.count).toBe(2);
      expect(result.warning).toBe('Only 2 polarized launcher(s) fitted (expected 3 for full polarized fit)');
    });
  });

  describe('enrichProximityWithFCs', () => {
    const createFCMap = (): Map<string, FCInfo> => {
      const map = new Map<string, FCInfo>();
      map.set('100', {
        fc_id: 1,
        status: 'Active',
        rank: 'Senior FC',
        main_character_name: 'Test FC 1',
      });
      map.set('200', {
        fc_id: 2,
        status: 'Active',
        rank: 'Junior FC',
        main_character_name: 'Test FC 2',
      });
      return map;
    };

    it('should enrich relatedKillmails with FC info', () => {
      const fcMap = createFCMap();
      const proximityData: ProximityData = {
        relatedKillmails: [
          { killmail_id: 1, attackers: [100, 300, 400] },
          { killmail_id: 2, attackers: [200, 500] },
        ],
      };

      const result = enrichProximityWithFCs(proximityData, fcMap);

      expect(result.relatedKillmails?.[0].fleet_commanders).toHaveLength(1);
      expect(result.relatedKillmails?.[0].fleet_commanders?.[0].fc_id).toBe(1);
      expect(result.relatedKillmails?.[1].fleet_commanders).toHaveLength(1);
      expect(result.relatedKillmails?.[1].fleet_commanders?.[0].fc_id).toBe(2);
    });

    it('should enrich victimAsAttacker with FC info', () => {
      const fcMap = createFCMap();
      const proximityData: ProximityData = {
        victimAsAttacker: [{ killmail_id: 1, attackers: [100, 200] }],
      };

      const result = enrichProximityWithFCs(proximityData, fcMap);

      expect(result.victimAsAttacker?.[0].fleet_commanders).toHaveLength(2);
    });

    it('should not add fleet_commanders if no FCs found', () => {
      const fcMap = createFCMap();
      const proximityData: ProximityData = {
        relatedKillmails: [{ killmail_id: 1, attackers: [999, 888] }],
      };

      const result = enrichProximityWithFCs(proximityData, fcMap);

      expect(result.relatedKillmails?.[0].fleet_commanders).toBeUndefined();
    });

    it('should deduplicate FCs in the same killmail', () => {
      const fcMap = new Map<string, FCInfo>();
      fcMap.set('100', { fc_id: 1, status: 'Active', rank: 'Senior FC', main_character_name: 'FC' });
      fcMap.set('101', { fc_id: 1, status: 'Active', rank: 'Senior FC', main_character_name: 'FC' });

      const proximityData: ProximityData = {
        relatedKillmails: [{ killmail_id: 1, attackers: [100, 101] }],
      };

      const result = enrichProximityWithFCs(proximityData, fcMap);

      expect(result.relatedKillmails?.[0].fleet_commanders).toHaveLength(1);
    });

    it('should return unchanged data for empty fcMap', () => {
      const proximityData: ProximityData = {
        relatedKillmails: [{ killmail_id: 1, attackers: [100] }],
      };

      const result = enrichProximityWithFCs(proximityData, new Map());

      expect(result).toEqual(proximityData);
    });

    it('should handle null proximityData', () => {
      const fcMap = createFCMap();
      // @ts-expect-error Testing null input
      const result = enrichProximityWithFCs(null, fcMap);
      expect(result).toBeNull();
    });

    it('should handle killmails without attackers array', () => {
      const fcMap = createFCMap();
      const proximityData: ProximityData = {
        relatedKillmails: [{ killmail_id: 1 }],
      };

      const result = enrichProximityWithFCs(proximityData, fcMap);

      expect(result.relatedKillmails?.[0]).toEqual({ killmail_id: 1 });
    });
  });
});
