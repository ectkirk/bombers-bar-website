import { NextResponse } from 'next/server';
import { updateFleetStatuses } from '@/lib/fleet/statusUpdater';
import { handleRouteError } from '@/lib/api/errorHandler';
import { escapeIcalText, formatIcalDate, foldLine } from '@/lib/ical/formatter';
import { findCalendarFleets } from '@/lib/queries/fleets';
import { env } from '@/lib/config/env';
import type { PublicFleetRow } from '@/lib/queries/fleets';

function buildDescription(fleet: PublicFleetRow): string {
  const parts: string[] = [];

  if (fleet.staging_system) {
    parts.push(`Staging: ${fleet.staging_system}`);
  }

  if (fleet.comms_channel) {
    parts.push(`Comms: ${fleet.comms_channel}`);
  }

  if (fleet.description) {
    if (parts.length > 0) {
      parts.push('');
    }
    parts.push(fleet.description);
  }

  return parts.join('\n');
}

function generateVEvent(fleet: PublicFleetRow): string {
  const startDate = new Date(fleet.scheduled_at);
  const durationMinutes = fleet.duration_minutes ?? 120;
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);
  const updatedAt = fleet.updated_at ? new Date(fleet.updated_at) : new Date();

  const summary = fleet.title || fleet.fleet_type_name;
  const description = buildDescription(fleet);
  const status = fleet.status === 'scheduled' ? 'CONFIRMED' : 'TENTATIVE';

  const lines = [
    'BEGIN:VEVENT',
    foldLine(`UID:fleet-${fleet.id}@${env.NEXT_PUBLIC_BASE_URL.replace(/^https?:\/\//, '')}`),
    foldLine(`DTSTAMP:${formatIcalDate(updatedAt)}`),
    foldLine(`DTSTART:${formatIcalDate(startDate)}`),
    foldLine(`DTEND:${formatIcalDate(endDate)}`),
    foldLine(`SUMMARY:${escapeIcalText(summary)}`),
    foldLine(`X-FC:${escapeIcalText(fleet.fc_name)}`),
    foldLine(`DESCRIPTION:${escapeIcalText(description)}`),
    `STATUS:${status}`,
  ];

  if (fleet.staging_system) {
    lines.push(foldLine(`LOCATION:${escapeIcalText(fleet.staging_system)}`));
  }

  lines.push('END:VEVENT');

  return lines.join('\r\n');
}

export async function GET() {
  try {
    await updateFleetStatuses();

    const fleets = await findCalendarFleets();

    const calendarParts = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Bombers Bar//Fleet Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Bombers Bar Fleets',
      ...fleets.map(generateVEvent),
      'END:VCALENDAR',
    ];
    const calendar = calendarParts.join('\r\n');

    return new NextResponse(calendar, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bombers-bar-fleets.ics"',
        'Cache-Control': 'public, max-age=300',
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to generate calendar', 'PUBLIC');
  }
}
