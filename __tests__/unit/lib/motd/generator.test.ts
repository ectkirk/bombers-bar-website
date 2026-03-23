import { describe, it, expect } from 'vitest';
import { generateMOTD, generateFleetSection } from '@/lib/motd/generator';
import type { FleetManagement } from '@/types';

describe('MOTD Generator', () => {
  const createMockFleet = (overrides: Partial<FleetManagement> = {}): FleetManagement =>
    ({
      id: 1,
      scheduled_at: '2024-01-17T14:00:00Z',
      fc_name: 'Test FC',
      fleet_type_name: 'Armada',
      title: 'Test Fleet',
      ...overrides,
    }) as FleetManagement;

  describe('generateMOTD', () => {
    it('should include header with FAQ links', () => {
      const result = generateMOTD([]);

      expect(result).toContain('BB: FAQ');
      expect(result).toContain('BB: Fittings');
      expect(result).toContain('BB: Skill Plans');
    });

    it('should include O\'Bombercare section', () => {
      const result = generateMOTD([]);

      expect(result).toContain("O'Bombercare (SRP)");
      expect(result).toContain('Bombers Bar SRP');
    });

    it('should include fleet type legend', () => {
      const result = generateMOTD([]);

      expect(result).toContain('Upcoming Fleets');
      expect(result).toContain('Armada');
      expect(result).toContain('Barracuda');
      expect(result).toContain('Habakuk');
      expect(result).toContain('Whaling');
    });

    it('should show "No fleets currently scheduled" when empty', () => {
      const result = generateMOTD([]);

      expect(result).toContain('No fleets currently scheduled');
    });

    it('should show "Fleet when?" for next fleet when empty', () => {
      const result = generateMOTD([]);

      expect(result).toContain('Fleet when?');
    });

    it('should include fleet entry for single fleet', () => {
      const fleet = createMockFleet({
        scheduled_at: '2024-01-17T14:00:00Z',
        fc_name: 'Test FC',
        fleet_type_name: 'Armada',
        title: 'Test Fleet',
      });

      const result = generateMOTD([fleet]);

      expect(result).toContain('17/1 1400 Armada w/ Test FC - Test Fleet');
    });

    it('should use correct color for Armada fleet type', () => {
      const fleet = createMockFleet({ fleet_type_name: 'Armada' });
      const result = generateMOTD([fleet]);

      expect(result).toContain('#ff00ffff');
    });

    it('should use correct color for Barracuda fleet type', () => {
      const fleet = createMockFleet({ fleet_type_name: 'Barracuda' });
      const result = generateMOTD([fleet]);

      expect(result).toContain('#ffb2b2b2');
    });

    it('should use correct color for Habakuk fleet type', () => {
      const fleet = createMockFleet({ fleet_type_name: 'Habakuk' });
      const result = generateMOTD([fleet]);

      expect(result).toContain('#ff007f00');
    });

    it('should use correct color for Whaling fleet type', () => {
      const fleet = createMockFleet({ fleet_type_name: 'Whaling' });
      const result = generateMOTD([fleet]);

      expect(result).toContain('#ffff00ff');
    });

    it('should use yellow for Other/unknown fleet type', () => {
      const fleet = createMockFleet({ fleet_type_name: 'Other' });
      const result = generateMOTD([fleet]);

      expect(result).toContain('#ffffff00');
    });

    it('should include Next Fleet section with first fleet', () => {
      const fleet = createMockFleet({
        scheduled_at: '2024-01-17T14:00:00Z',
        fc_name: 'Test FC',
        fleet_type_name: 'Armada',
        title: null,
      });

      const result = generateMOTD([fleet]);

      expect(result).toContain('Next Fleet:');
      expect(result).toContain('size="24"');
    });

    it('should include multiple fleets', () => {
      const fleets = [
        createMockFleet({ id: 1, fc_name: 'FC One', fleet_type_name: 'Armada' }),
        createMockFleet({ id: 2, fc_name: 'FC Two', fleet_type_name: 'Barracuda' }),
      ];

      const result = generateMOTD(fleets);

      expect(result).toContain('FC One');
      expect(result).toContain('FC Two');
    });

    it('should include footer with FC request message', () => {
      const result = generateMOTD([]);

      expect(result).toContain('Want more fleets?');
      expect(result).toContain('DM your favorite FC');
    });
  });

  describe('generateFleetSection', () => {
    it('should return "No fleets" message for empty array', () => {
      const result = generateFleetSection([]);

      expect(result).toBe('<font size="14" color="#ff00ffff">No fleets currently scheduled</font>');
    });

    it('should format single fleet with font tags', () => {
      const fleet = createMockFleet({
        scheduled_at: '2024-01-17T14:00:00Z',
        fc_name: 'Test FC',
        fleet_type_name: 'Armada',
        title: 'Test Fleet',
      });

      const result = generateFleetSection([fleet]);

      expect(result).toContain('<font size="14"');
      expect(result).toContain('17/1 1400 Armada w/ Test FC - Test Fleet');
      expect(result).toContain('</font>');
    });

    it('should join multiple fleets with <br> tags', () => {
      const fleets = [
        createMockFleet({ id: 1, fc_name: 'FC One' }),
        createMockFleet({ id: 2, fc_name: 'FC Two' }),
      ];

      const result = generateFleetSection(fleets);

      expect(result).toContain('<br>');
      expect(result).toContain('FC One');
      expect(result).toContain('FC Two');
    });
  });
});
