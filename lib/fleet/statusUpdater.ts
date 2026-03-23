import { postToDiscord } from '@/lib/discord/webhook';
import {
  buildDailySummaryEmbed,
  buildImminentFleetEmbed,
  buildFleetStartedEmbed,
} from '@/lib/discord/fleetScheduler';
import { logger } from '@/lib/utils/logger';
import {
  findFleetsForImminentAlert,
  updateFleetImminentNotified,
  findFleetsToStart,
  updateFleetStarted,
  findInProgressFleets,
  updateFleetsCompleted,
  findUpcomingScheduledFleets,
  FleetWithRelationsRow,
} from '@/lib/queries/fleets';
import type { FleetStatusUpdateResult } from '@/types/api';
import type { FleetManagement } from '@/types';
import {
  MS_PER_HOUR,
  FLEET_PROXIMITY_BUFFER_HOURS,
  DAILY_SUMMARY_HOUR_UTC,
  DAILY_SUMMARY_WINDOW_HOURS,
} from '@/lib/constants/time';

async function withRetry<T>(fn: () => Promise<T>, retries = 3, delay = 1000): Promise<T> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === retries) throw error;
      await new Promise((r) => setTimeout(r, delay * attempt));
    }
  }
  throw new Error('Retry failed');
}

function mapFleetToManagement(fleet: FleetWithRelationsRow): FleetManagement {
  return {
    id: fleet.id,
    scheduled_at: fleet.scheduled_at.toISOString(),
    timezone: fleet.timezone || 'UTC',
    duration_minutes: fleet.duration_minutes || 120,
    fleet_type_id: fleet.fleet_type_id,
    fleet_type_name: fleet.fleet_type_name,
    fc_id: fleet.fc_id,
    fc_name: fleet.fc_name,
    fc_rank: fleet.fc_rank ?? undefined,
    title: fleet.title,
    description: fleet.description,
    staging_system: fleet.staging_system,
    comms_channel: fleet.comms_channel,
    status: fleet.status as 'scheduled' | 'in_progress' | 'completed' | 'cancelled',
    actual_start_time: null,
    actual_end_time: null,
    participant_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    created_by: 0,
    updated_by: null,
  };
}

async function sendImminentAlerts(webhookUrl: string): Promise<number> {
  const now = new Date();
  const alertWindowMs = FLEET_PROXIMITY_BUFFER_HOURS * MS_PER_HOUR;
  const alertThreshold = new Date(now.getTime() + alertWindowMs);

  const fleetsToAlert = await findFleetsForImminentAlert(now, alertThreshold);

  let alertsSent = 0;
  for (const fleet of fleetsToAlert) {
    const fleetData = mapFleetToManagement(fleet);
    const embed = buildImminentFleetEmbed(fleetData);
    const result = await postToDiscord(webhookUrl, embed);

    if (result.success) {
      await updateFleetImminentNotified(fleet.id, now);
      alertsSent++;
      logger.info('Sent imminent fleet alert', { module: 'FLEET_STATUS', fleetId: fleet.id });
    } else {
      logger.error('Failed to send imminent alert', new Error(result.error), {
        module: 'FLEET_STATUS',
        fleetId: fleet.id,
      });
    }
  }

  return alertsSent;
}

async function transitionAndNotifyStartedFleets(webhookUrl: string | null): Promise<number> {
  const now = new Date();

  const fleetsToStart = await findFleetsToStart(now);

  let startedCount = 0;
  for (const fleet of fleetsToStart) {
    let notificationSent = !!fleet.started_notified_at;

    if (webhookUrl && !fleet.started_notified_at) {
      const fleetData = mapFleetToManagement(fleet);
      const embed = buildFleetStartedEmbed(fleetData);
      const result = await postToDiscord(webhookUrl, embed);

      if (result.success) {
        notificationSent = true;
      } else {
        logger.error('Failed to send fleet started notification', new Error(result.error), {
          module: 'FLEET_STATUS',
          fleetId: fleet.id,
        });
      }
    }

    await updateFleetStarted(fleet.id, now, notificationSent);
    startedCount++;
    logger.info('Fleet transitioned to in_progress', { module: 'FLEET_STATUS', fleetId: fleet.id });
  }

  return startedCount;
}

async function transitionCompletedFleets(): Promise<number> {
  const now = new Date();

  const inProgressFleets = await withRetry(() => findInProgressFleets());

  const fleetsToComplete = inProgressFleets.filter((fleet) => {
    const endTime = new Date(
      fleet.scheduled_at.getTime() + (fleet.duration_minutes ?? 120) * 60000
    );
    return now >= endTime;
  });

  if (fleetsToComplete.length === 0) return 0;

  const completedCount = await withRetry(() =>
    updateFleetsCompleted(
      fleetsToComplete.map((f) => f.id),
      now
    )
  );

  return completedCount;
}

async function sendDailySummary(webhookUrl: string): Promise<boolean> {
  const now = new Date();
  const currentHour = now.getUTCHours();
  const currentMinute = now.getUTCMinutes();

  if (currentHour !== DAILY_SUMMARY_HOUR_UTC || currentMinute >= 5) {
    return false;
  }

  const windowEnd = new Date(now.getTime() + DAILY_SUMMARY_WINDOW_HOURS * MS_PER_HOUR);

  const upcomingFleets = await findUpcomingScheduledFleets(now, windowEnd);

  if (upcomingFleets.length === 0) {
    logger.info('No fleets within 24h, skipping daily summary', { module: 'FLEET_STATUS' });
    return false;
  }

  const fleets = upcomingFleets.map(mapFleetToManagement);
  const embed = buildDailySummaryEmbed(fleets);
  const result = await postToDiscord(webhookUrl, embed);

  if (result.success) {
    logger.info('Sent daily fleet summary', { module: 'FLEET_STATUS', fleetCount: fleets.length });
  } else {
    logger.error('Failed to send daily summary', new Error(result.error), {
      module: 'FLEET_STATUS',
    });
  }

  return result.success;
}

export async function updateFleetStatuses(): Promise<FleetStatusUpdateResult> {
  const webhookUrl = process.env.DISCORD_FLEET_SCHEDULER_WEBHOOK_URL || null;

  let imminentAlerts = 0;
  let dailySummarySent = false;

  if (webhookUrl) {
    imminentAlerts = await sendImminentAlerts(webhookUrl);
    dailySummarySent = await sendDailySummary(webhookUrl);
  } else {
    logger.warn('DISCORD_FLEET_SCHEDULER_WEBHOOK_URL not configured', { module: 'FLEET_STATUS' });
  }

  const started = await transitionAndNotifyStartedFleets(webhookUrl);
  const completed = await transitionCompletedFleets();

  return {
    success: true,
    updated: started + completed,
    started,
    completed,
    imminentAlerts,
    dailySummarySent,
  };
}
