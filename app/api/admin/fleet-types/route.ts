import { NextResponse } from 'next/server';
import { canManage } from '@/lib/auth/apiAuth';
import { withAuth } from '@/lib/api/withAuth';
import { handleRouteError } from '@/lib/api/errorHandler';
import {
  findFleetTypes,
  findFleetTypesWithCounts,
  findFleetTypeByName,
  createFleetType,
  updateFleetType,
  findFleetTypeWithDoctrineCount,
  deleteFleetType,
} from '@/lib/queries/fleets';
import { formatFleetType } from '@/lib/api/formatters';

export const GET = withAuth(async (request) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const includeInactive = searchParams.get('include_inactive') === 'true';
    const skipCounts = searchParams.get('skip_counts') === 'true';

    if (skipCounts) {
      const fleetTypes = await findFleetTypes(includeInactive);

      return NextResponse.json({
        success: true,
        fleet_types: fleetTypes.map(formatFleetType),
      });
    }

    const fleetTypes = await findFleetTypesWithCounts(includeInactive);

    const formattedFleetTypes = fleetTypes.map((ft) => ({
      ...formatFleetType(ft),
      doctrine_count: ft.doctrine_count,
      active_doctrine_count: ft.active_doctrine_count,
    }));

    return NextResponse.json({
      success: true,
      fleet_types: formattedFleetTypes,
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch fleet types');
  }
});

export const POST = withAuth(
  async (request, user) => {
    try {
      const body = await request.json();
      const { name, description, display_order } = body;

      if (!name || !name.trim()) {
        return NextResponse.json(
          { success: false, error: 'Fleet type name is required' },
          { status: 400 }
        );
      }

      const existing = await findFleetTypeByName(name.trim());

      if (existing) {
        return NextResponse.json(
          { success: false, error: 'Fleet type with this name already exists' },
          { status: 409 }
        );
      }

      const fleetType = await createFleetType({
        name: name.trim(),
        description: description?.trim() ?? null,
        display_order: display_order ?? 0,
        created_by: String(user.character_id),
      });

      return NextResponse.json({
        success: true,
        fleet_type: formatFleetType(fleetType),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to create fleet type');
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
          { success: false, error: 'Missing or invalid fleet type ID' },
          { status: 400 }
        );
      }

      const body = await request.json();
      const { name, description, is_active, display_order } = body;

      const fleetType = await updateFleetType(parseInt(id), {
        name: name !== undefined ? name.trim() : undefined,
        description: description !== undefined ? (description?.trim() ?? null) : undefined,
        is_active,
        display_order,
        updated_by: String(user.character_id),
      });

      if (!fleetType) {
        return NextResponse.json(
          { success: false, error: 'Fleet type not found' },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        fleet_type: formatFleetType(fleetType),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to update fleet type');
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
          { success: false, error: 'Missing or invalid fleet type ID' },
          { status: 400 }
        );
      }

      const fleetType = await findFleetTypeWithDoctrineCount(parseInt(id));

      if (!fleetType) {
        return NextResponse.json(
          { success: false, error: 'Fleet type not found' },
          { status: 404 }
        );
      }

      const assignmentCount = fleetType.doctrine_assignment_count;

      await deleteFleetType(parseInt(id));

      return NextResponse.json({
        success: true,
        message: `Fleet type "${fleetType.name}" deleted (${assignmentCount} doctrine assignments removed)`,
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to delete fleet type');
    }
  },
  { permission: (user) => canManage(user.roles) }
);
