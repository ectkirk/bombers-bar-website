import { NextRequest, NextResponse } from 'next/server';
import { isAuthorizedRole } from '@/lib/auth/permissions';
import { verifyAuth } from '@/lib/auth/apiAuth';
import { parseAndCategorizeFitting, formatForDatabase, getShipInfo, getGroupInfo } from '@/lib/esi';
import { getErrorMessage } from '@/types/api';
import type { ESIShipInfo } from '@/types/api';
import type {
  ParsedAndCategorizedFitting,
  DatabaseFormattedFitting,
  ESIGroupInfo,
} from '@/types/esi';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';

type ShipInfo = ESIShipInfo;
type GroupInfo = ESIGroupInfo;

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAuth();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const hasAuthorizedRole = user.roles?.some((role: string) => isAuthorizedRole(role));

    if (!hasAuthorizedRole) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Authorized role required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { fitting_text } = body;

    if (!fitting_text || !fitting_text.trim()) {
      return NextResponse.json(
        { success: false, error: 'fitting_text is required' },
        { status: 400 }
      );
    }

    let categorized: ParsedAndCategorizedFitting;
    try {
      categorized = (await parseAndCategorizeFitting(
        fitting_text.trim()
      )) as ParsedAndCategorizedFitting;
    } catch (error: unknown) {
      return NextResponse.json(
        { success: false, error: 'Failed to parse fitting: ' + getErrorMessage(error) },
        { status: 400 }
      );
    }

    let shipInfo: ShipInfo;
    try {
      shipInfo = (await getShipInfo(categorized.ship_type_id)) as ShipInfo;
    } catch (error: unknown) {
      logger.error('Failed to fetch ship info', error, { module: 'ESI' });
      return NextResponse.json(
        { success: false, error: 'Failed to fetch ship information from ESI' },
        { status: 400 }
      );
    }

    let groupInfo: GroupInfo;
    try {
      groupInfo = (await getGroupInfo(shipInfo.group_id)) as GroupInfo;
    } catch {
      logger.warn('Failed to fetch group info, using fallback', { module: 'ESI' });
      groupInfo = {
        group_id: shipInfo.group_id,
        name: 'Unknown',
        category_id: 0,
        published: false,
        types: [],
      };
    }

    // T3 Cruiser slots come from subsystems, not the hull — count fitted modules instead
    const isStrategicCruiser = groupInfo.name === 'Strategic Cruiser';
    const actualHighSlots = isStrategicCruiser
      ? Math.min(8, categorized.high_slot_modules.filter((m) => m && m.type_id).length)
      : shipInfo.high_slots;
    const actualMidSlots = isStrategicCruiser
      ? Math.min(8, categorized.mid_slot_modules.filter((m) => m && m.type_id).length)
      : shipInfo.mid_slots;
    const actualLowSlots = isStrategicCruiser
      ? Math.min(8, categorized.low_slot_modules.filter((m) => m && m.type_id).length)
      : shipInfo.low_slots;

    // ESI reports 5 subsystem slots for T3 but the 5th is deprecated
    const actualSubsystemSlots = isStrategicCruiser ? 4 : shipInfo.subsystem_slots || 0;

    const formatted = formatForDatabase(categorized, {
      ...shipInfo,
      high_slots: actualHighSlots,
      mid_slots: actualMidSlots,
      low_slots: actualLowSlots,
    }) as DatabaseFormattedFitting;

    return NextResponse.json({
      success: true,
      fitting: {
        ship_type_id: categorized.ship_type_id,
        ship_name: shipInfo.name,
        ship_group_id: shipInfo.group_id,
        ship_group_name: groupInfo.name,
        name: categorized.name,

        high_slots: actualHighSlots,
        mid_slots: actualMidSlots,
        low_slots: actualLowSlots,
        rig_slots: shipInfo.rig_slots,
        subsystem_slots: actualSubsystemSlots,
        launcher_hardpoints: shipInfo.launcher_hardpoints,
        turret_hardpoints: shipInfo.turret_hardpoints,
        cargo_capacity: shipInfo.cargo_capacity,

        high_slot_modules: formatted.high_slot_modules,
        mid_slot_modules: formatted.mid_slot_modules,
        low_slot_modules: formatted.low_slot_modules,
        rig_modules: formatted.rig_modules,
        subsystem_modules: formatted.subsystem_modules,
        drone_bay: formatted.drone_bay,
        cargo_items: formatted.cargo_items,

        module_counts: {
          high: categorized.high_slot_modules.filter((m) => m && m.type_id).length,
          mid: categorized.mid_slot_modules.filter((m) => m && m.type_id).length,
          low: categorized.low_slot_modules.filter((m) => m && m.type_id).length,
          rig: categorized.rig_modules.filter((m) => m && m.type_id).length,
          subsystem: categorized.subsystem_modules?.filter((m) => m && m.type_id).length || 0,
          drone: categorized.drone_bay.length,
          cargo: categorized.cargo_items.length,
        },
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to import fitting', 'ESI');
  }
}
