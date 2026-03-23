import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { withAuth } from '@/lib/api/withAuth';
import { updateFleetStatuses } from '@/lib/fleet/statusUpdater';
import { handleRouteError } from '@/lib/api/errorHandler';
import {
  findFleetById,
  findFleetTypeById,
  findActiveFleetCommanderById,
  updateFleet,
  cancelFleet,
} from '@/lib/queries/fleets';
import type { UpdateFleetData } from '@/lib/queries/fleets';
import { formatFleet } from '@/lib/api/formatters';
import { ROLE_GROUPS } from '@/lib/auth/permissions';
import { FLEET_STATUSES } from '@/lib/constants/eve';

export const GET = withAuth(async (request, user, context) => {
  try {
    await updateFleetStatuses();

    const { id } = await context!.params;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameter: id' },
        { status: 400 }
      );
    }

    const fleet = await findFleetById(parseInt(id));

    if (!fleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      fleet: formatFleet(fleet),
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch fleet');
  }
});

export const PUT = withAuth(async (request, user, context) => {
  try {
    const { id } = await context!.params;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameter: id' },
        { status: 400 }
      );
    }

    const existingFleet = await findFleetById(parseInt(id));

    if (!existingFleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    const isAdminOrCouncil = user.roles?.some((role: string) =>
      (ROLE_GROUPS.CAN_MANAGE_FCS as readonly string[]).includes(role)
    );
    const isFleetFC = user.character_id === Number(existingFleet.fc_character_id);

    if (!isAdminOrCouncil && !isFleetFC) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only the fleet FC or Council can edit this fleet' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      scheduled_at,
      timezone,
      duration_minutes,
      fleet_type_id,
      fc_id,
      title,
      description,
      staging_system,
      comms_channel,
      status,
      actual_start_time,
      actual_end_time,
      participant_count,
    } = body;

    if (scheduled_at) {
      const scheduledDate = new Date(scheduled_at);
      if (isNaN(scheduledDate.getTime())) {
        return NextResponse.json(
          { success: false, error: 'Invalid scheduled_at date format' },
          { status: 400 }
        );
      }
    }

    if (fleet_type_id) {
      const fleetType = await findFleetTypeById(fleet_type_id);
      if (!fleetType) {
        return NextResponse.json(
          { success: false, error: 'Fleet type not found' },
          { status: 404 }
        );
      }
    }

    if (fc_id) {
      const fc = await findActiveFleetCommanderById(fc_id);
      if (!fc) {
        return NextResponse.json(
          { success: false, error: 'Fleet commander not found or not active' },
          { status: 404 }
        );
      }
    }

    const updateData: UpdateFleetData = {
      updated_by: String(user.character_id),
    };

    let fieldCount = 0;

    if (scheduled_at !== undefined) {
      const newScheduledAt = new Date(scheduled_at);
      updateData.scheduled_at = newScheduledAt;

      if (existingFleet.status === 'in_progress' && newScheduledAt > new Date()) {
        updateData.status = 'scheduled';
      }

      updateData.imminent_notified_at = null;
      updateData.started_notified_at = null;
      fieldCount++;
    }
    if (timezone !== undefined) {
      updateData.timezone = timezone;
      fieldCount++;
    }
    if (duration_minutes !== undefined) {
      updateData.duration_minutes = duration_minutes;
      fieldCount++;
    }
    if (fleet_type_id !== undefined) {
      updateData.fleet_type_id = fleet_type_id;
      fieldCount++;
    }
    if (fc_id !== undefined) {
      updateData.fc_id = fc_id;
      fieldCount++;
    }
    if (title !== undefined) {
      updateData.title = title;
      fieldCount++;
    }
    if (description !== undefined) {
      updateData.description = description;
      fieldCount++;
    }
    if (staging_system !== undefined) {
      updateData.staging_system = staging_system;
      fieldCount++;
    }
    if (comms_channel !== undefined) {
      updateData.comms_channel = comms_channel;
      fieldCount++;
    }
    if (status !== undefined) {
      if (!(FLEET_STATUSES as readonly string[]).includes(status)) {
        return NextResponse.json(
          { success: false, error: `Invalid status. Must be one of: ${FLEET_STATUSES.join(', ')}` },
          { status: 400 }
        );
      }
      updateData.status = status;
      fieldCount++;
    }
    if (actual_start_time !== undefined) {
      updateData.actual_start_time = actual_start_time ? new Date(actual_start_time) : null;
      fieldCount++;
    }
    if (actual_end_time !== undefined) {
      updateData.actual_end_time = actual_end_time ? new Date(actual_end_time) : null;
      fieldCount++;
    }
    if (participant_count !== undefined) {
      updateData.participant_count = participant_count;
      fieldCount++;
    }

    if (fieldCount === 0) {
      return NextResponse.json({ success: false, error: 'No fields to update' }, { status: 400 });
    }

    const fleet = await updateFleet(parseInt(id), updateData);

    revalidatePath('/');

    return NextResponse.json({
      success: true,
      fleet: formatFleet(fleet),
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to update fleet');
  }
});

export const DELETE = withAuth(async (request, user, context) => {
  try {
    const { id } = await context!.params;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameter: id' },
        { status: 400 }
      );
    }

    const fleet = await findFleetById(parseInt(id));

    if (!fleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    const isAdminOrCouncil = user.roles?.some((role: string) =>
      (ROLE_GROUPS.CAN_MANAGE_FCS as readonly string[]).includes(role)
    );
    const isFleetFC = user.character_id === Number(fleet.fc_character_id);

    if (!isAdminOrCouncil && !isFleetFC) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only the fleet FC or Council can delete this fleet' },
        { status: 403 }
      );
    }

    if (fleet.status === 'completed') {
      return NextResponse.json(
        {
          success: false,
          error: 'Cannot delete completed fleet. Use status update to cancel instead.',
        },
        { status: 400 }
      );
    }

    const updatedFleet = await cancelFleet(parseInt(id), String(user.character_id));

    revalidatePath('/');

    return NextResponse.json({
      success: true,
      message: 'Fleet cancelled successfully',
      fleet: formatFleet(updatedFleet),
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to delete fleet');
  }
});
