import { describe, it, expect } from 'vitest';
import { extractFleetDisplayInfo, formatFleetLine } from '@/lib/fleet/formatters';
import type { FleetManagement } from '@/types';

describe('Fleet Formatters', () => {
  const createMockFleet = (overrides: Partial<FleetManagement> = {}): FleetManagement =>
    ({
      id: 1,
      scheduled_at: '2024-01-17T14:00:00Z',
      fc_name: 'Test FC',
      fleet_type_name: 'Armada',
      title: 'Test Fleet',
      ...overrides,
    }) as FleetManagement;

  describe('extractFleetDisplayInfo', () => {
    it('should extract day and month from scheduled_at', () => {
      const fleet = createMockFleet({ scheduled_at: '2024-01-17T14:00:00Z' });
      const info = extractFleetDisplayInfo(fleet);

      expect(info.day).toBe(17);
      expect(info.month).toBe(1);
    });

    it('should extract time in HHMM format without colon', () => {
      const fleet = createMockFleet({ scheduled_at: '2024-01-17T14:30:00Z' });
      const info = extractFleetDisplayInfo(fleet);

      expect(info.time).toBe('1430');
    });

    it('should handle midnight time', () => {
      const fleet = createMockFleet({ scheduled_at: '2024-01-17T00:00:00Z' });
      const info = extractFleetDisplayInfo(fleet);

      expect(info.time).toBe('0000');
    });

    it('should use TBD for missing fc_name', () => {
      const fleet = createMockFleet({ fc_name: null });
      const info = extractFleetDisplayInfo(fleet);

      expect(info.fcName).toBe('TBD');
    });

    it('should use Fleet for missing fleet_type_name', () => {
      const fleet = createMockFleet({ fleet_type_name: null });
      const info = extractFleetDisplayInfo(fleet);

      expect(info.fleetType).toBe('Fleet');
    });

    it('should format title suffix with dash', () => {
      const fleet = createMockFleet({ title: 'Special Op' });
      const info = extractFleetDisplayInfo(fleet);

      expect(info.titleSuffix).toBe(' - Special Op');
    });

    it('should return empty string for missing title', () => {
      const fleet = createMockFleet({ title: null });
      const info = extractFleetDisplayInfo(fleet);

      expect(info.titleSuffix).toBe('');
    });

    it('should handle December date correctly', () => {
      const fleet = createMockFleet({ scheduled_at: '2024-12-25T20:00:00Z' });
      const info = extractFleetDisplayInfo(fleet);

      expect(info.day).toBe(25);
      expect(info.month).toBe(12);
    });
  });

  describe('formatFleetLine', () => {
    it('should format complete fleet info', () => {
      const fleet = createMockFleet({
        scheduled_at: '2024-01-17T14:00:00Z',
        fc_name: 'Test FC',
        fleet_type_name: 'Armada',
        title: 'Test Fleet',
      });

      const result = formatFleetLine(fleet);

      expect(result).toBe('17/1 1400 Armada w/ Test FC - Test Fleet');
    });

    it('should format fleet without title', () => {
      const fleet = createMockFleet({
        scheduled_at: '2024-01-17T14:00:00Z',
        fc_name: 'Test FC',
        fleet_type_name: 'Barracuda',
        title: null,
      });

      const result = formatFleetLine(fleet);

      expect(result).toBe('17/1 1400 Barracuda w/ Test FC');
    });

    it('should format fleet with missing FC', () => {
      const fleet = createMockFleet({
        scheduled_at: '2024-01-17T14:00:00Z',
        fc_name: null,
        fleet_type_name: 'Habakuk',
        title: null,
      });

      const result = formatFleetLine(fleet);

      expect(result).toBe('17/1 1400 Habakuk w/ TBD');
    });

    it('should format fleet with missing fleet type', () => {
      const fleet = createMockFleet({
        scheduled_at: '2024-01-17T14:00:00Z',
        fc_name: 'Test FC',
        fleet_type_name: null,
        title: null,
      });

      const result = formatFleetLine(fleet);

      expect(result).toBe('17/1 1400 Fleet w/ Test FC');
    });
  });
});
