import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { canManage } from '@/lib/auth/apiAuth';
import { parsePaginationParams } from '@/lib/api/queryParams';
import { CreateBanRequest, UpdateBanRequest } from '@/types/api';
import { handleRouteError } from '@/lib/api/errorHandler';
import { findBans, findBanById, createBan, updateBan, deleteBan } from '@/lib/queries/bans';
import { formatBan } from '@/lib/api/formatters';

export const GET = withAuth(async (request) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get('type');
    const banType = searchParams.get('ban_type') as 'bb' | 'xup' | 'hk' | null;
    const search = searchParams.get('search');
    const { limit, offset } = parsePaginationParams(searchParams);

    const { bans, total } = await findBans({
      type,
      banType,
      search,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      bans: bans.map(formatBan),
      count: bans.length,
      total,
      pagination: {
        limit,
        offset,
        total,
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to load bans', 'BANS');
  }
});

export const POST = withAuth(
  async (request) => {
    try {
      const body = (await request.json()) as CreateBanRequest;
      const { name, type, esi_id, bb_banned, xup_banned, hk_banned, banned_by, reason, ban_date } =
        body;

      if (!name || !type) {
        return NextResponse.json({ error: 'Missing required fields: name, type' }, { status: 400 });
      }

      const ban = await createBan({
        name,
        esi_id: esi_id ?? null,
        type,
        bb_banned: bb_banned ?? false,
        xup_banned: xup_banned ?? false,
        hk_banned: hk_banned ?? false,
        banned_by: banned_by ?? null,
        reason: reason ?? null,
        ban_date: ban_date ? new Date(ban_date) : new Date(),
      });

      return NextResponse.json(
        {
          success: true,
          ban: formatBan(ban),
        },
        { status: 201 }
      );
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to create ban', 'BANS');
    }
  },
  { permission: (user) => canManage(user.roles) }
);

export const PUT = withAuth(
  async (request) => {
    try {
      const body = (await request.json()) as UpdateBanRequest;
      const {
        id,
        name,
        esi_id,
        type,
        bb_banned,
        xup_banned,
        hk_banned,
        banned_by,
        reason,
        ban_date,
      } = body;

      if (!id) {
        return NextResponse.json({ error: 'Missing required field: id' }, { status: 400 });
      }

      const existing = await findBanById(id);
      if (!existing) {
        return NextResponse.json({ error: 'Ban entry not found' }, { status: 404 });
      }

      const ban = await updateBan(id, {
        name,
        esi_id,
        type,
        bb_banned,
        xup_banned,
        hk_banned,
        banned_by,
        reason,
        ban_date: ban_date !== undefined ? (ban_date ? new Date(ban_date) : null) : undefined,
      });

      if (!ban) {
        return NextResponse.json({ error: 'Failed to update ban' }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        ban: formatBan(ban),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to update ban', 'BANS');
    }
  },
  { permission: (user) => canManage(user.roles) }
);

export const DELETE = withAuth(
  async (request) => {
    try {
      const searchParams = request.nextUrl.searchParams;
      const id = searchParams.get('id');

      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json({ error: 'Missing or invalid parameter: id' }, { status: 400 });
      }

      const existing = await findBanById(parseInt(id));
      if (!existing) {
        return NextResponse.json({ error: 'Ban entry not found' }, { status: 404 });
      }

      const ban = await deleteBan(parseInt(id));

      if (!ban) {
        return NextResponse.json({ error: 'Failed to delete ban' }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        message: 'Ban entry deleted successfully',
        ban: formatBan(ban),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to delete ban', 'BANS');
    }
  },
  { permission: (user) => canManage(user.roles) }
);
