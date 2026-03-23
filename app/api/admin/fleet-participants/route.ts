import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { resolveIds } from '@/lib/esi';
import { AddFleetParticipantRequest } from '@/types/api';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';
import { ROLE_GROUPS } from '@/lib/auth/permissions';
import {
  findFleetById,
  findFleetParticipants,
  findFleetParticipantWithFleet,
  findFleetParticipantByCharacter,
  createFleetParticipant,
  deleteFleetParticipant,
} from '@/lib/queries/fleets';

export const GET = withAuth(async (request) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fleet_id = searchParams.get('fleet_id');

    if (!fleet_id) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameter: fleet_id' },
        { status: 400 }
      );
    }

    const fleet = await findFleetById(parseInt(fleet_id));

    if (!fleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    const participants = await findFleetParticipants(parseInt(fleet_id));

    return NextResponse.json({
      success: true,
      participants: participants.map((p) => ({
        id: p.id,
        fleet_id: p.fleet_id,
        character_id: Number(p.character_id),
        character_name: p.character_name,
        role: p.role,
        added_at: p.added_at,
        added_by: p.added_by ? Number(p.added_by) : null,
        kill_count: p.kill_count,
      })),
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch participants');
  }
});

export const POST = withAuth(async (request, user) => {
  try {
    const body = (await request.json()) as AddFleetParticipantRequest;
    const { fleet_id, character_name, role } = body;

    if (!fleet_id || !character_name) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields: fleet_id, character_name',
        },
        { status: 400 }
      );
    }

    const fleet = await findFleetById(fleet_id);

    if (!fleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    const isAdminOrCouncil = user.roles?.some((role: string) =>
      (ROLE_GROUPS.CAN_MANAGE_FCS as readonly string[]).includes(role)
    );
    const isFleetFC = user.character_id === Number(fleet.fc_character_id);

    if (!isAdminOrCouncil && !isFleetFC) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only the fleet FC or Council can manage participants' },
        { status: 403 }
      );
    }

    let character_id: number;
    try {
      const resolvedIds = await resolveIds([character_name.trim()]);

      if (!resolvedIds.characters || resolvedIds.characters.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Character "${character_name}" not found. Please check the spelling and try again.`,
          },
          { status: 400 }
        );
      }

      character_id = resolvedIds.characters[0].id;
    } catch (esiError: unknown) {
      logger.error('ESI character resolution failed', esiError, { module: 'ADMIN' });
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to resolve character name. Please try again later.',
        },
        { status: 500 }
      );
    }

    const existing = await findFleetParticipantByCharacter(fleet_id, String(character_id));

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Participant already added to this fleet' },
        { status: 400 }
      );
    }

    const participant = await createFleetParticipant({
      fleet_id,
      character_id: String(character_id),
      character_name,
      role: role || null,
      added_by: String(user.character_id),
    });

    return NextResponse.json(
      {
        success: true,
        participant: {
          ...participant,
          character_id: Number(participant.character_id),
          added_by: participant.added_by ? Number(participant.added_by) : null,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to add participant');
  }
});

export const DELETE = withAuth(async (request, user) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { success: false, error: 'Missing or invalid parameter: id' },
        { status: 400 }
      );
    }

    const participant = await findFleetParticipantWithFleet(parseInt(id));

    if (!participant) {
      return NextResponse.json({ success: false, error: 'Participant not found' }, { status: 404 });
    }

    const isAdminOrCouncil = user.roles?.some((role: string) =>
      (ROLE_GROUPS.CAN_MANAGE_FCS as readonly string[]).includes(role)
    );
    const isFleetFC = user.character_id === Number(participant.fc_character_id);

    if (!isAdminOrCouncil && !isFleetFC) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only the fleet FC or Council can manage participants' },
        { status: 403 }
      );
    }

    await deleteFleetParticipant(parseInt(id));

    return NextResponse.json({
      success: true,
      message: 'Participant removed successfully',
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to delete participant');
  }
});
