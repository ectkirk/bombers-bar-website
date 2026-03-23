import { NextResponse } from 'next/server';
import { findFCs } from '@/lib/queries/fcs';
import { handleRouteError } from '@/lib/api/errorHandler';

export async function GET() {
  try {
    const { fcs } = await findFCs({
      status: 'Active',
      limit: 500,
      offset: 0,
    });

    return NextResponse.json({
      success: true,
      fcs: fcs.map((fc) => ({
        id: fc.id,
        main_character_name: fc.main_character_name,
        rank: fc.rank,
      })),
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch FCs', 'PUBLIC');
  }
}
