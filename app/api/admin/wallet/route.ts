import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { parsePaginationParams } from '@/lib/api/queryParams';
import { findJournalEntriesForDisplay } from '@/lib/queries/wallet';
import { handleRouteError } from '@/lib/api/errorHandler';
import { ROLE_GROUPS } from '@/lib/auth/permissions';

export const GET = withAuth(async (request: NextRequest, user) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const { limit } = parsePaginationParams(searchParams, { maxLimit: 500 });
    const offset = (page - 1) * limit;
    const refTypeFilter = searchParams.get('ref_type') || null;
    const division = parseInt(searchParams.get('division') || '4') || 4;

    if (division !== 4) {
      const canAccessAllDivisions = user.roles?.some((role) =>
        (ROLE_GROUPS.CAN_ACCESS_ALL_DIVISIONS as readonly string[]).includes(role)
      );

      if (!canAccessAllDivisions) {
        return NextResponse.json(
          {
            success: false,
            error: 'Accountant, Council, or Admin access required for this division',
          },
          { status: 403 }
        );
      }
    }

    const { entries, total } = await findJournalEntriesForDisplay({
      division,
      refType: refTypeFilter,
      limit,
      offset,
    });

    const totalPages = Math.ceil(total / limit);

    const journal = entries.map((entry) => ({
      ...entry,
      amount: Number(entry.amount),
      balance: Number(entry.balance),
      tax: entry.tax ? Number(entry.tax) : null,
    }));

    return NextResponse.json({
      success: true,
      journal,
      count: journal.length,
      pagination: {
        page,
        limit,
        total_entries: total,
        total_pages: totalPages,
        has_next: page < totalPages,
        has_prev: page > 1,
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch wallet history', 'WALLET');
  }
});
