import { NextRequest, NextResponse } from 'next/server';

import { withAuth } from '@/lib/api/withAuth';
import { parsePaginationParams } from '@/lib/api/queryParams';
import { findProcessedMails, findProcessedMailById } from '@/lib/queries/srp';
import { handleRouteError } from '@/lib/api/errorHandler';

export const GET = withAuth(async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const { limit, offset } = parsePaginationParams(searchParams);
    const mail_id = searchParams.get('mail_id');

    if (mail_id) {
      const mail = await findProcessedMailById(BigInt(mail_id));

      if (!mail) {
        return NextResponse.json({ success: false, error: 'Mail not found' }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        mail: {
          ...mail,
          mail_id: Number(mail.mail_id),
          from_character_id: mail.from_character_id ? Number(mail.from_character_id) : null,
          srp_request_id: mail.srp_request_id,
        },
      });
    }

    const { rows: mails, total } = await findProcessedMails(status, limit, offset);

    const serializedMails = mails.map((mail) => ({
      ...mail,
      mail_id: Number(mail.mail_id),
      from_character_id: mail.from_character_id ? Number(mail.from_character_id) : null,
    }));

    return NextResponse.json({
      success: true,
      mails: serializedMails,
      count: mails.length,
      total,
      limit,
      offset,
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch processed mails');
  }
});
