import { NextRequest, NextResponse } from 'next/server';
import { resolveIds, getTypeInfo } from '@/lib/esi';
import { handleRouteError } from '@/lib/api/errorHandler';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { operation, params } = body;

    if (!operation) {
      return NextResponse.json({ success: false, error: 'operation required' }, { status: 400 });
    }

    let result;

    switch (operation) {
      case 'resolveIds':
        if (!params?.names || !Array.isArray(params.names)) {
          return NextResponse.json(
            { success: false, error: 'names array required' },
            { status: 400 }
          );
        }
        if (params.names.length > 50) {
          return NextResponse.json(
            { success: false, error: 'Maximum 50 names per request' },
            { status: 400 }
          );
        }
        result = await resolveIds(params.names);
        break;

      case 'getTypeInfo':
        if (!params?.typeId) {
          return NextResponse.json({ success: false, error: 'typeId required' }, { status: 400 });
        }
        result = await getTypeInfo(params.typeId);
        break;

      default:
        return NextResponse.json(
          { success: false, error: `Unknown operation: ${operation}` },
          { status: 400 }
        );
    }

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'ESI operation failed', 'ESI');
  }
}
