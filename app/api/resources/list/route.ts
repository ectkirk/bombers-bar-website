import { NextResponse } from 'next/server';
import { listDocuments } from '@/lib/queries/documents';
import { handleRouteError } from '@/lib/api/errorHandler';

export async function GET() {
  try {
    const documents = await listDocuments();

    return NextResponse.json({
      success: true,
      documents,
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to load resources', 'RESOURCES');
  }
}
