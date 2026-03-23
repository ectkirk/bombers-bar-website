import { NextRequest, NextResponse } from 'next/server';
import {
  findDocumentContentByFilename,
  updateDocumentContent,
  softDeleteDocument,
} from '@/lib/queries/documents';
import { getPublicSession } from '@/lib/auth/session';
import { canViewPrivateResources, canEditResources } from '@/lib/auth/permissions';
import { handleRouteError } from '@/lib/api/errorHandler';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;

    if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
    }

    const document = await findDocumentContentByFilename(filename);

    if (!document) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    if (document.is_private) {
      const session = await getPublicSession();

      if (!session) {
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
      }

      if (!session.roles || !canViewPrivateResources(session.roles)) {
        return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
      }
    }

    return NextResponse.json({ content: document.content });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to load resource', 'RESOURCES');
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;

    if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
    }

    const session = await getPublicSession();

    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!session.roles || !canEditResources(session.roles)) {
      return NextResponse.json(
        { error: 'Only admin and election officer can edit documents' },
        { status: 403 }
      );
    }

    const { content } = await request.json();

    if (typeof content !== 'string') {
      return NextResponse.json({ error: 'Invalid content' }, { status: 400 });
    }

    const updatedCount = await updateDocumentContent(
      filename,
      content,
      BigInt(session.character_id)
    );

    if (updatedCount === 0) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to save resource', 'RESOURCES');
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params;

    if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
    }

    const session = await getPublicSession();

    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!session.roles || !canEditResources(session.roles)) {
      return NextResponse.json(
        { error: 'Only admin and election officer can delete documents' },
        { status: 403 }
      );
    }

    const deletedCount = await softDeleteDocument(filename, BigInt(session.character_id));

    if (deletedCount === 0) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to delete resource', 'RESOURCES');
  }
}
