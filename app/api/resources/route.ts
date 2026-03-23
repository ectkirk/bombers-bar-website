import { NextRequest, NextResponse } from 'next/server';
import { documentExists, createDocument } from '@/lib/queries/documents';
import { getPublicSession } from '@/lib/auth/session';
import { canEditResources } from '@/lib/auth/permissions';
import { handleRouteError } from '@/lib/api/errorHandler';

export async function POST(request: NextRequest) {
  try {
    const session = await getPublicSession();

    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!session.roles || !canEditResources(session.roles)) {
      return NextResponse.json(
        { error: 'Only admin and election officer can create documents' },
        { status: 403 }
      );
    }

    const { title, filename, content, isPrivate } = await request.json();

    if (!title || !filename || typeof content !== 'string') {
      return NextResponse.json({ error: 'Invalid title, filename, or content' }, { status: 400 });
    }

    if (filename.includes('..') || filename.includes('/')) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
    }

    const finalFilename = filename.endsWith('.md') ? filename : `${filename}.md`;

    const exists = await documentExists(finalFilename);

    if (exists) {
      return NextResponse.json(
        { error: 'Document with this filename already exists' },
        { status: 400 }
      );
    }

    await createDocument(
      title,
      finalFilename,
      content,
      isPrivate || false,
      BigInt(session.character_id)
    );

    return NextResponse.json({ success: true, filename: finalFilename });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to create resource', 'RESOURCES');
  }
}
