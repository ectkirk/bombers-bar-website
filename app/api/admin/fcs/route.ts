import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { canManage } from '@/lib/auth/apiAuth';
import { parsePaginationParams } from '@/lib/api/queryParams';
import { getAdminCharacterIds } from '@/lib/auth/roles';
import { CreateFCRequest, UpdateFCRequest } from '@/types/api';
import { handleRouteError } from '@/lib/api/errorHandler';
import {
  findFCs,
  findFCById,
  findActiveFCById,
  createFC,
  updateFC,
  softDeleteFC,
} from '@/lib/queries/fcs';
import { formatFC } from '@/lib/api/formatters';

function canManageFC(
  userRoles: string[],
  targetFC: { is_admin: boolean; access_level: string | null } | null = null
): boolean {
  const isAdmin = userRoles?.some((role: string) => role === 'admin');
  const isCouncil = userRoles?.some((role: string) => role === 'Council');
  const isElectionOfficer = userRoles?.some((role: string) => role === 'Election Officer');

  if (isAdmin) return true;

  if (!targetFC) {
    return isCouncil || isElectionOfficer;
  }

  if (isCouncil) {
    const targetIsAdmin = targetFC.is_admin;
    const targetIsCouncil = targetFC.access_level === 'Council';
    return !targetIsAdmin && !targetIsCouncil;
  }

  if (isElectionOfficer) {
    return !targetFC.is_admin;
  }

  return false;
}

export const GET = withAuth(async (request) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const rank = searchParams.get('rank');
    const search = searchParams.get('search');
    const { limit, offset } = parsePaginationParams(searchParams, { defaultLimit: 500 });

    const { fcs: fcRecords, total } = await findFCs({
      status,
      rank,
      search,
      limit,
      offset,
    });

    const adminIds = getAdminCharacterIds();
    const fcs = fcRecords.map((fc) => formatFC(fc, adminIds));

    return NextResponse.json({
      success: true,
      fcs,
      count: fcs.length,
      total,
      pagination: {
        limit,
        offset,
        total,
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to load FCs');
  }
});

export const POST = withAuth(
  async (request) => {
    try {
      const body = (await request.json()) as CreateFCRequest;
      const {
        status,
        rank,
        main_character_id,
        main_character_name,
        bb_corp_alt_id,
        bb_corp_alt_name,
        additional_alts,
        notes,
        access_level,
      } = body;

      if (!main_character_id || !main_character_name || !rank || !status) {
        return NextResponse.json(
          {
            error: 'Missing required fields: main_character_id, main_character_name, rank, status',
          },
          { status: 400 }
        );
      }

      const fcRecord = await createFC({
        status,
        rank,
        main_character_id,
        main_character_name,
        bb_corp_alt_id: bb_corp_alt_id ?? null,
        bb_corp_alt_name: bb_corp_alt_name ?? null,
        additional_alts: additional_alts ?? [],
        notes: notes ?? null,
        access_level: access_level ?? null,
      });

      const adminIds = getAdminCharacterIds();

      return NextResponse.json(
        {
          success: true,
          fc: formatFC(fcRecord, adminIds),
        },
        { status: 201 }
      );
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to create FC');
    }
  },
  { permission: (user) => canManageFC(user.roles) }
);

export const PUT = withAuth(
  async (request, user) => {
    try {
      const body = (await request.json()) as UpdateFCRequest;
      const {
        id,
        status,
        rank,
        main_character_id,
        main_character_name,
        bb_corp_alt_id,
        bb_corp_alt_name,
        additional_alts,
        notes,
        access_level,
      } = body;

      if (!id) {
        return NextResponse.json({ error: 'Missing required field: id' }, { status: 400 });
      }

      const existingFC = await findFCById(id);

      if (!existingFC) {
        return NextResponse.json({ error: 'FC not found' }, { status: 404 });
      }

      const adminIds = getAdminCharacterIds();
      const targetFC = {
        is_admin: adminIds.includes(Number(existingFC.main_character_id)),
        access_level: existingFC.access_level,
      };

      if (!canManageFC(user.roles, targetFC)) {
        return NextResponse.json(
          { error: 'Forbidden', message: 'You do not have permission to edit this FC' },
          { status: 403 }
        );
      }

      const fcRecord = await updateFC(id, {
        status,
        rank,
        main_character_id,
        main_character_name,
        bb_corp_alt_id,
        bb_corp_alt_name,
        additional_alts,
        notes,
        access_level,
      });

      if (!fcRecord) {
        return NextResponse.json({ error: 'Failed to update FC' }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        fc: formatFC(fcRecord, adminIds),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to update FC');
    }
  },
  { permission: (user) => canManageFC(user.roles) }
);

export const DELETE = withAuth(
  async (request) => {
    try {
      const searchParams = request.nextUrl.searchParams;
      const id = searchParams.get('id');

      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json({ error: 'Missing or invalid parameter: id' }, { status: 400 });
      }

      const existing = await findActiveFCById(parseInt(id));

      if (!existing) {
        return NextResponse.json({ error: 'FC not found or already deleted' }, { status: 404 });
      }

      const fcRecord = await softDeleteFC(parseInt(id));

      if (!fcRecord) {
        return NextResponse.json({ error: 'Failed to delete FC' }, { status: 500 });
      }

      const adminIds = getAdminCharacterIds();

      return NextResponse.json({
        success: true,
        message: 'FC deleted successfully',
        fc: formatFC(fcRecord, adminIds),
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to delete FC');
    }
  },
  { permission: (user) => canManage(user.roles) }
);
