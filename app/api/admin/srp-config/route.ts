import { NextRequest, NextResponse } from 'next/server';
import {
  findShipTypes,
  findShipTypeById,
  findShipTypeByTypeId,
  findShipTypeByTypeIdExcluding,
  createShipType,
  updateShipType,
  deactivateShipType,
  type SrpShipTypeRow,
} from '@/lib/queries/srp';
import { canManage } from '@/lib/auth/apiAuth';
import { withAuth } from '@/lib/api/withAuth';
import { parsePaginationParams } from '@/lib/api/queryParams';
import { handleRouteError } from '@/lib/api/errorHandler';

function formatShipType(shipType: SrpShipTypeRow) {
  return {
    ...shipType,
    type_id: Number(shipType.type_id),
    group_id: Number(shipType.group_id),
    base_payout: Number(shipType.base_payout),
    polarized_payout: shipType.polarized_payout ? Number(shipType.polarized_payout) : null,
    created_by: shipType.created_by ? Number(shipType.created_by) : null,
    updated_by: shipType.updated_by ? Number(shipType.updated_by) : null,
  };
}

export const GET = withAuth(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const is_active_param = searchParams.get('is_active');
    const group_name = searchParams.get('group_name') || undefined;
    const search = searchParams.get('search') || undefined;
    const { limit, offset } = parsePaginationParams(searchParams, { defaultLimit: 500 });

    const is_active = is_active_param !== null ? is_active_param === 'true' : null;

    const { rows: shipTypes, total } = await findShipTypes(
      { is_active, group_name, search },
      limit,
      offset
    );

    return NextResponse.json({
      success: true,
      ship_types: shipTypes.map(formatShipType),
      count: shipTypes.length,
      total,
      pagination: {
        limit,
        offset,
        total,
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to load ship types', 'SRP');
  }
});

export const POST = withAuth(
  async (request: NextRequest, user) => {
    try {
      const body = await request.json();
      const {
        type_id,
        type_name,
        group_id,
        group_name,
        base_payout,
        polarized_payout,
        fc_discretion,
        is_active,
        notes,
      } = body;

      if (!type_id || !type_name || !group_id || !group_name || base_payout === undefined) {
        return NextResponse.json(
          {
            error: 'Missing required fields: type_id, type_name, group_id, group_name, base_payout',
          },
          { status: 400 }
        );
      }

      const existing = await findShipTypeByTypeId(BigInt(type_id));

      if (existing) {
        return NextResponse.json(
          { success: false, error: `"${type_name}" is already in the system` },
          { status: 409 }
        );
      }

      const shipType = await createShipType({
        type_id: BigInt(type_id),
        type_name,
        group_id: BigInt(group_id),
        group_name,
        base_payout: BigInt(base_payout),
        polarized_payout: polarized_payout ? BigInt(polarized_payout) : null,
        fc_discretion: fc_discretion ?? false,
        is_active: is_active ?? true,
        notes: notes ?? null,
        created_by: BigInt(user.character_id),
      });

      return NextResponse.json(
        {
          success: true,
          ship_type: formatShipType(shipType),
        },
        { status: 201 }
      );
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to create ship type', 'SRP');
    }
  },
  { permission: (user) => canManage(user.roles) }
);

export const PUT = withAuth(
  async (request: NextRequest, user) => {
    try {
      const body = await request.json();
      const {
        id,
        type_id,
        type_name,
        group_id,
        group_name,
        base_payout,
        polarized_payout,
        fc_discretion,
        is_active,
        notes,
      } = body;

      if (!id) {
        return NextResponse.json({ error: 'Missing required field: id' }, { status: 400 });
      }

      const existing = await findShipTypeById(id);

      if (!existing) {
        return NextResponse.json({ error: 'Ship type not found' }, { status: 404 });
      }

      if (type_id) {
        const typeIdConflict = await findShipTypeByTypeIdExcluding(BigInt(type_id), id);

        if (typeIdConflict) {
          return NextResponse.json(
            {
              success: false,
              error: `Another ship type "${typeIdConflict.type_name}" with this type_id already exists`,
            },
            { status: 409 }
          );
        }
      }

      const shipType = await updateShipType(id, {
        type_id: type_id ? BigInt(type_id) : undefined,
        type_name: type_name ?? undefined,
        group_id: group_id ? BigInt(group_id) : undefined,
        group_name: group_name ?? undefined,
        base_payout: base_payout !== undefined ? BigInt(base_payout) : undefined,
        polarized_payout:
          polarized_payout !== undefined
            ? polarized_payout
              ? BigInt(polarized_payout)
              : null
            : undefined,
        fc_discretion: fc_discretion ?? undefined,
        is_active: is_active ?? undefined,
        notes: notes !== undefined ? notes : undefined,
        updated_by: BigInt(user.character_id),
      });

      if (!shipType) {
        return NextResponse.json({ error: 'Failed to update ship type' }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        ship_type: formatShipType(shipType),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to update ship type', 'SRP');
    }
  },
  { permission: (user) => canManage(user.roles) }
);

export const DELETE = withAuth(
  async (request: NextRequest) => {
    try {
      const searchParams = request.nextUrl.searchParams;
      const id = searchParams.get('id');

      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json({ error: 'Missing or invalid parameter: id' }, { status: 400 });
      }

      const shipType = await deactivateShipType(parseInt(id));

      if (!shipType) {
        return NextResponse.json({ error: 'Ship type not found' }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        message: 'Ship type deactivated successfully',
        ship_type: formatShipType(shipType),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to deactivate ship type', 'SRP');
    }
  },
  { permission: (user) => canManage(user.roles) }
);
