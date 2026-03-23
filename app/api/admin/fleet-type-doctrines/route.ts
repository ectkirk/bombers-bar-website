import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { getErrorMessage } from '@/types/api';
import { handleRouteError } from '@/lib/api/errorHandler';
import {
  findFleetTypeDoctrines,
  createFleetTypeDoctrineAssignment,
  deleteFleetTypeDoctrineAssignment,
} from '@/lib/queries/fleets';

export const GET = withAuth(async (request) => {
  try {
    const { searchParams } = new URL(request.url);
    const fleetTypeId = searchParams.get('fleet_type_id');

    if (!fleetTypeId) {
      return NextResponse.json(
        { success: false, error: 'fleet_type_id is required' },
        { status: 400 }
      );
    }

    const assignments = await findFleetTypeDoctrines(parseInt(fleetTypeId));

    const doctrines = assignments.map((a) => ({
      ...a,
      ship_type_id: Number(a.ship_type_id),
      ship_group_id: a.ship_group_id ? Number(a.ship_group_id) : null,
      cargo_capacity: a.cargo_capacity ? Number(a.cargo_capacity) : null,
      created_by: a.created_by ? Number(a.created_by) : null,
      updated_by: a.updated_by ? Number(a.updated_by) : null,
    }));

    return NextResponse.json({
      success: true,
      doctrines,
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch fleet type doctrines');
  }
});

export const POST = withAuth(async (request) => {
  try {
    const body = await request.json();
    const { fleet_type_id, doctrine_id } = body;

    if (!fleet_type_id || !doctrine_id) {
      return NextResponse.json(
        { success: false, error: 'fleet_type_id and doctrine_id are required' },
        { status: 400 }
      );
    }

    const assignment = await createFleetTypeDoctrineAssignment(fleet_type_id, doctrine_id);

    return NextResponse.json({
      success: true,
      assignment,
    });
  } catch (error: unknown) {
    const errorMessage = getErrorMessage(error);
    if (errorMessage.includes('duplicate key') || errorMessage.includes('unique constraint')) {
      return NextResponse.json(
        { success: false, error: 'Doctrine already assigned to this fleet type' },
        { status: 409 }
      );
    }

    return handleRouteError(error, 'Failed to assign doctrine to fleet type');
  }
});

export const DELETE = withAuth(async (request) => {
  try {
    const { searchParams } = new URL(request.url);
    const fleetTypeId = searchParams.get('fleet_type_id');
    const doctrineId = searchParams.get('doctrine_id');

    if (!fleetTypeId || !doctrineId) {
      return NextResponse.json(
        { success: false, error: 'fleet_type_id and doctrine_id are required' },
        { status: 400 }
      );
    }

    const deletedCount = await deleteFleetTypeDoctrineAssignment(
      parseInt(fleetTypeId),
      parseInt(doctrineId)
    );

    if (deletedCount === 0) {
      return NextResponse.json({ success: false, error: 'Assignment not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Doctrine unassigned from fleet type',
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to unassign doctrine from fleet type');
  }
});
