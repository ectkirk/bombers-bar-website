import { NextRequest, NextResponse } from 'next/server';
import { parsePaginationParams } from '@/lib/api/queryParams';
import { updateFleetStatuses } from '@/lib/fleet/statusUpdater';
import { handleRouteError } from '@/lib/api/errorHandler';
import { findPublicFleets } from '@/lib/queries/fleets';

export async function GET(request: NextRequest) {
  try {
    await updateFleetStatuses();

    const searchParams = request.nextUrl.searchParams;
    const from_date = searchParams.get('from_date');
    const to_date = searchParams.get('to_date');
    const include_completed = searchParams.get('include_completed') === 'true';
    const { limit } = parsePaginationParams(searchParams, { defaultLimit: 50 });

    const fleets = await findPublicFleets({
      from_date: from_date ? new Date(from_date) : null,
      to_date: to_date ? new Date(to_date) : null,
      limit,
      include_completed,
    });

    return NextResponse.json({
      success: true,
      fleets: fleets.map((f) => ({
        id: f.id,
        scheduled_at: f.scheduled_at,
        timezone: f.timezone,
        duration_minutes: f.duration_minutes,
        fleet_type_id: f.fleet_type_id,
        title: f.title,
        description: f.description,
        staging_system: f.staging_system,
        comms_channel: f.comms_channel,
        status: f.status,
        fleet_type_name: f.fleet_type_name,
        fleet_type_description: f.fleet_type_description,
        fc_name: f.fc_name,
        fc_rank: f.fc_rank,
        participant_count: f.participant_count ?? 0,
      })),
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch fleets', 'PUBLIC');
  }
}
