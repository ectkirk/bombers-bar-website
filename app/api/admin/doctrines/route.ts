import { NextResponse } from 'next/server';
import { canManage } from '@/lib/auth/apiAuth';
import { withAuth } from '@/lib/api/withAuth';
import { CreateDoctrineRequest, UpdateDoctrineRequest } from '@/types/api';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';
import {
  findDoctrineById,
  findDoctrines,
  findDoctrineByName,
  createDoctrine,
  updateDoctrine,
  deleteDoctrine,
  getDoctrineShipName,
  createFleetTypeDoctrine,
} from '@/lib/queries/doctrines';
import { formatDoctrine } from '@/lib/api/formatters';

export const GET = withAuth(async (request) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const includeInactive = searchParams.get('include_inactive') === 'true';
    const id = searchParams.get('id');
    const search = searchParams.get('search');
    const shipTypeId = searchParams.get('ship_type_id');

    if (id) {
      if (isNaN(parseInt(id))) {
        return NextResponse.json({ success: false, error: 'Invalid doctrine ID' }, { status: 400 });
      }
      const doctrine = await findDoctrineById(parseInt(id));

      if (!doctrine) {
        return NextResponse.json({ success: false, error: 'Doctrine not found' }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        doctrine: formatDoctrine(doctrine),
      });
    }

    const doctrines = await findDoctrines({
      includeInactive,
      search,
      shipTypeId: shipTypeId ? parseInt(shipTypeId) : null,
    });

    return NextResponse.json({
      success: true,
      doctrines: doctrines.map(formatDoctrine),
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch doctrines');
  }
});

export const POST = withAuth(
  async (request, user) => {
    try {
      const body = (await request.json()) as CreateDoctrineRequest & { fleet_type_id?: number };
      const {
        name,
        ship_type_id,
        ship_name,
        ship_group_id,
        ship_group_name,
        high_slots,
        mid_slots,
        low_slots,
        rig_slots,
        subsystem_slots,
        high_slot_modules,
        mid_slot_modules,
        low_slot_modules,
        rig_modules,
        subsystem_modules,
        drone_bay,
        cargo_items,
        notes,
        display_order,
        fleet_type_id,
      } = body;

      if (!name || !ship_type_id || !ship_name) {
        return NextResponse.json(
          { success: false, error: 'name, ship_type_id, and ship_name are required' },
          { status: 400 }
        );
      }

      const formattedName = `${ship_name} (${name.trim()})`;

      const existing = await findDoctrineByName(formattedName);

      if (existing) {
        return NextResponse.json(
          { success: false, error: 'A doctrine with this name already exists' },
          { status: 409 }
        );
      }

      const doctrine = await createDoctrine({
        name: formattedName,
        ship_type_id,
        ship_name,
        ship_group_id: ship_group_id ?? null,
        ship_group_name: ship_group_name ?? null,
        high_slots: high_slots ?? 0,
        mid_slots: mid_slots ?? 0,
        low_slots: low_slots ?? 0,
        rig_slots: rig_slots ?? 0,
        subsystem_slots: subsystem_slots ?? 0,
        high_slot_modules: high_slot_modules ?? [],
        mid_slot_modules: mid_slot_modules ?? [],
        low_slot_modules: low_slot_modules ?? [],
        rig_modules: rig_modules ?? [],
        subsystem_modules: subsystem_modules ?? [],
        drone_bay: drone_bay ?? [],
        cargo_items: cargo_items ?? [],
        notes: notes ?? null,
        display_order: display_order ?? 0,
        created_by: user.character_id,
      });

      if (fleet_type_id) {
        try {
          await createFleetTypeDoctrine(fleet_type_id, doctrine.id);
        } catch (err: unknown) {
          logger.error('Failed to auto-assign doctrine to fleet type', err, { module: 'ADMIN' });
        }
      }

      return NextResponse.json({
        success: true,
        doctrine: formatDoctrine(doctrine),
      });
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'code' in error) {
        const dbError = error as { code: string };
        if (dbError.code === '23505') {
          return NextResponse.json(
            { success: false, error: 'A doctrine with this configuration already exists' },
            { status: 409 }
          );
        }
      }

      return handleRouteError(error, 'Failed to create doctrine');
    }
  },
  { permission: (user) => canManage(user.roles) }
);

export const PUT = withAuth(
  async (request, user) => {
    try {
      const searchParams = request.nextUrl.searchParams;
      const id = searchParams.get('id');

      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json(
          { success: false, error: 'Missing or invalid doctrine ID' },
          { status: 400 }
        );
      }

      const body = (await request.json()) as UpdateDoctrineRequest;
      const {
        name,
        high_slot_modules,
        mid_slot_modules,
        low_slot_modules,
        rig_modules,
        subsystem_modules,
        drone_bay,
        cargo_items,
        notes,
        is_active,
        display_order,
      } = body;

      const shipName = await getDoctrineShipName(parseInt(id));

      if (!shipName) {
        return NextResponse.json({ success: false, error: 'Doctrine not found' }, { status: 404 });
      }

      const formattedName = name !== undefined ? `${shipName} (${name.trim()})` : undefined;

      const doctrine = await updateDoctrine(parseInt(id), {
        name: formattedName,
        high_slot_modules,
        mid_slot_modules,
        low_slot_modules,
        rig_modules,
        subsystem_modules,
        drone_bay,
        cargo_items,
        notes,
        is_active,
        display_order,
        updated_by: user.character_id,
      });

      if (!doctrine) {
        return NextResponse.json(
          { success: false, error: 'Failed to update doctrine' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        doctrine: formatDoctrine(doctrine),
      });
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'code' in error) {
        const dbError = error as { code: string };
        if (dbError.code === '23505') {
          return NextResponse.json(
            { success: false, error: 'A doctrine with this configuration already exists' },
            { status: 409 }
          );
        }
      }

      return handleRouteError(error, 'Failed to update doctrine');
    }
  },
  { permission: (user) => canManage(user.roles) }
);

export const DELETE = withAuth(
  async (request) => {
    try {
      const searchParams = request.nextUrl.searchParams;
      const id = searchParams.get('id');

      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json(
          { success: false, error: 'Missing or invalid doctrine ID' },
          { status: 400 }
        );
      }

      const result = await deleteDoctrine(parseInt(id));

      if (!result) {
        return NextResponse.json({ success: false, error: 'Doctrine not found' }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        message: `Doctrine "${result.name}" deleted`,
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to delete doctrine');
    }
  },
  { permission: (user) => canManage(user.roles) }
);
