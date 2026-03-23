import { NextRequest, NextResponse } from 'next/server';
import { findFleetById } from '@/lib/queries/fleets/core';
import { handleRouteError } from '@/lib/api/errorHandler';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fleetIdParam = searchParams.get('fleet_id');

    if (!fleetIdParam) {
      return NextResponse.json(
        { success: false, error: 'fleet_id is required' },
        { status: 400 }
      );
    }

    const fleetId = parseInt(fleetIdParam, 10);

    if (isNaN(fleetId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid fleet_id' },
        { status: 400 }
      );
    }

    const fleet = await findFleetById(fleetId);

    if (!fleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    if (fleet.status === 'cancelled') {
      return NextResponse.json(
        { success: false, error: 'Feedback not available for cancelled fleets' },
        { status: 400 }
      );
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const fleetDate = new Date(fleet.scheduled_at);
    if (fleetDate < thirtyDaysAgo) {
      return NextResponse.json(
        { success: false, error: 'Feedback not available for fleets older than 30 days' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      fleet: {
        fleet_type_name: fleet.fleet_type_name,
        fc_name: fleet.fc_name,
        scheduled_at: fleet.scheduled_at,
        duration_minutes: fleet.duration_minutes,
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch fleet data', 'PUBLIC');
  }
}
