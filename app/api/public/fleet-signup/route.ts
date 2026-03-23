import { NextRequest, NextResponse } from 'next/server';
import { resolveIds } from '@/lib/esi';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';
import { FLEET_ROLE_VALUES } from '@/lib/constants/fleetRoles';
import {
  findFleetForSignup,
  findFleetByIdBasic,
  findFleetParticipantByCharacter,
  createFleetParticipant,
} from '@/lib/queries/fleets';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fleetId = searchParams.get('fleet_id');

    if (!fleetId) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameter: fleet_id' },
        { status: 400 }
      );
    }

    const data = await findFleetForSignup(parseInt(fleetId));

    if (!data) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    if (data.fleet.status !== 'scheduled' && data.fleet.status !== 'in_progress') {
      return NextResponse.json(
        { success: false, error: 'Fleet is not currently accepting signups' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      fleet: {
        id: data.fleet.id,
        title: data.fleet.title,
        fleet_type_name: data.fleet.fleet_type_name,
        fc_name: data.fleet.fc_name,
        scheduled_at: data.fleet.scheduled_at,
        status: data.fleet.status,
        staging_system: data.fleet.staging_system,
      },
      participants: data.participants.map((p) => ({
        id: p.id,
        character_name: p.character_name,
        role: p.role,
      })),
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch fleet', 'PUBLIC');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fleet_id, character_name, role } = body;

    if (!fleet_id || !character_name || !role) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: fleet_id, character_name, role' },
        { status: 400 }
      );
    }

    if (!FLEET_ROLE_VALUES.includes(role)) {
      return NextResponse.json({ success: false, error: 'Invalid role selected' }, { status: 400 });
    }

    const fleet = await findFleetByIdBasic(fleet_id);

    if (!fleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    if (fleet.status !== 'scheduled' && fleet.status !== 'in_progress') {
      return NextResponse.json(
        { success: false, error: 'Fleet is not currently accepting signups' },
        { status: 400 }
      );
    }

    let character_id: number;
    let resolvedName: string;
    try {
      const resolvedIds = await resolveIds([character_name.trim()]);

      if (!resolvedIds.characters || resolvedIds.characters.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: `Character "${character_name}" not found in EVE Online. Please check the spelling.`,
          },
          { status: 400 }
        );
      }

      character_id = resolvedIds.characters[0].id;
      resolvedName = resolvedIds.characters[0].name;
    } catch (esiError: unknown) {
      logger.error('ESI character resolution failed', esiError, { module: 'PUBLIC' });
      return NextResponse.json(
        { success: false, error: 'Failed to verify character. Please try again.' },
        { status: 500 }
      );
    }

    const existing = await findFleetParticipantByCharacter(fleet_id, String(character_id));

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'You are already signed up for this fleet' },
        { status: 400 }
      );
    }

    const participant = await createFleetParticipant({
      fleet_id,
      character_id: String(character_id),
      character_name: resolvedName,
      role,
      added_by: null,
    });

    logger.info('Public fleet signup', {
      module: 'PUBLIC',
      fleetId: fleet_id,
      characterName: resolvedName,
      role,
    });

    return NextResponse.json(
      {
        success: true,
        participant: {
          id: participant.id,
          character_name: participant.character_name,
          role: participant.role,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to sign up. Please try again.', 'PUBLIC');
  }
}
