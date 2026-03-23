import { NextRequest, NextResponse } from 'next/server';
import { findSrpRequests } from '@/lib/queries/srp';
import { withAuth } from '@/lib/api/withAuth';
import { formatSRPRequest } from '@/lib/api/formatters';
import { handleRouteError } from '@/lib/api/errorHandler';
import { checkFleetProximityBatch } from '@/lib/fleet/proximity';

export const GET = withAuth(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const pageSize = Math.min(500, Math.max(1, parseInt(searchParams.get('pageSize') || '50') || 50));
    const status = searchParams.get('status') || undefined;
    const search = searchParams.get('search') || undefined;
    const sortBy = searchParams.get('sortBy') || 'submitted_at';
    const sortDirection = searchParams.get('sortDirection') || 'desc';

    const { rows: requests, total } = await findSrpRequests(
      { status, search },
      {
        page,
        pageSize,
        sortBy,
        sortDirection: sortDirection as 'asc' | 'desc',
      }
    );

    const formattedRequests = requests.map(formatSRPRequest);

    const killmailTimes = formattedRequests
      .filter((r: { id: number; killmail_time: Date | null }) => r.killmail_time)
      .map((r: { id: number; killmail_time: Date }) => ({
        id: r.id,
        time: new Date(r.killmail_time),
      }));

    const fleetProximityMap = await checkFleetProximityBatch(killmailTimes);

    const requestsWithProximity = formattedRequests.map((r: { id: number }) => ({
      ...r,
      fleet_proximity: fleetProximityMap.get(r.id) || null,
    }));

    return NextResponse.json({
      data: requestsWithProximity,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    return handleRouteError(error, 'Failed to fetch SRP requests', 'SRP');
  }
});
