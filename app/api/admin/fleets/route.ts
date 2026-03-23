import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { withAuth } from '@/lib/api/withAuth';
import { parsePaginationParams } from '@/lib/api/queryParams';
import { updateFleetStatuses } from '@/lib/fleet/statusUpdater';
import { postToDiscord } from '@/lib/discord/webhook';
import { buildRoleSignupEmbed, buildFleetCreatedEmbed } from '@/lib/discord/fleetScheduler';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';
import { env } from '@/lib/config/env';
import {
  findFleetsWithFilters,
  findFleetTypeById,
  findActiveFleetCommanderById,
  createFleet,
} from '@/lib/queries/fleets';
import { formatFleet } from '@/lib/api/formatters';

export const GET = withAuth(async (request) => {
  try {
    await updateFleetStatuses();

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const fc_id = searchParams.get('fc_id');
    const fleet_type_id = searchParams.get('fleet_type_id');
    const from_date = searchParams.get('from_date');
    const to_date = searchParams.get('to_date');
    const { limit, offset } = parsePaginationParams(searchParams, { defaultLimit: 50 });

    const { fleets, total } = await findFleetsWithFilters(
      {
        status: status ?? undefined,
        fc_id: fc_id ? parseInt(fc_id) : undefined,
        fleet_type_id: fleet_type_id ? parseInt(fleet_type_id) : undefined,
        from_date: from_date ? new Date(from_date) : undefined,
        to_date: to_date ? new Date(to_date) : undefined,
      },
      limit,
      offset
    );

    return NextResponse.json({
      success: true,
      fleets: fleets.map(formatFleet),
      pagination: {
        total,
        limit,
        offset,
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch fleets');
  }
});

export const POST = withAuth(async (request, user) => {
  try {
    const body = await request.json();
    const {
      scheduled_at,
      timezone = 'UTC',
      duration_minutes = 120,
      fleet_type_id,
      fc_id,
      title,
      description,
      staging_system,
      comms_channel,
    } = body;

    if (!scheduled_at || !fleet_type_id || !fc_id) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: scheduled_at, fleet_type_id, fc_id' },
        { status: 400 }
      );
    }

    const scheduledDate = new Date(scheduled_at);
    if (isNaN(scheduledDate.getTime())) {
      return NextResponse.json(
        { success: false, error: 'Invalid scheduled_at date format' },
        { status: 400 }
      );
    }

    const fleetType = await findFleetTypeById(fleet_type_id);
    if (!fleetType) {
      return NextResponse.json({ success: false, error: 'Fleet type not found' }, { status: 404 });
    }

    const fc = await findActiveFleetCommanderById(fc_id);
    if (!fc) {
      return NextResponse.json(
        { success: false, error: 'Fleet commander not found or not active' },
        { status: 404 }
      );
    }

    const fleet = await createFleet({
      scheduled_at: scheduledDate,
      timezone,
      duration_minutes,
      fleet_type_id,
      fc_id,
      title: title || null,
      description: description || null,
      staging_system: staging_system || null,
      comms_channel: comms_channel || null,
      created_by: String(user.character_id),
    });

    revalidatePath('/');

    const rolesWebhookUrl = process.env.DISCORD_FLEET_ROLES_WEBHOOK_URL;
    if (rolesWebhookUrl) {
      const baseUrl = env.NEXT_PUBLIC_BASE_URL;
      const signupUrl = `${baseUrl}/fleet-signup/${fleet.id}`;
      const embed = buildRoleSignupEmbed(
        {
          id: fleet.id,
          title: fleet.title,
          fleet_type_name: fleet.fleet_type_name,
          fc_name: fleet.fc_name,
          scheduled_at: fleet.scheduled_at.toISOString(),
        },
        signupUrl
      );
      const discordResult = await postToDiscord(rolesWebhookUrl, embed);
      if (!discordResult.success) {
        logger.error('Failed to post fleet signup to Discord', new Error(discordResult.error), {
          module: 'ADMIN',
          fleetId: fleet.id,
        });
      }
    }

    const schedulerWebhookUrl = process.env.DISCORD_FLEET_SCHEDULER_WEBHOOK_URL;
    if (schedulerWebhookUrl) {
      const embed = buildFleetCreatedEmbed({
        title: fleet.title,
        fleet_type_name: fleet.fleet_type_name,
        fc_name: fleet.fc_name,
        scheduled_at: fleet.scheduled_at.toISOString(),
      });
      const discordResult = await postToDiscord(schedulerWebhookUrl, embed);
      if (!discordResult.success) {
        logger.error('Failed to post new fleet to Discord', new Error(discordResult.error), {
          module: 'ADMIN',
          fleetId: fleet.id,
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        fleet: formatFleet(fleet),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to create fleet');
  }
});
