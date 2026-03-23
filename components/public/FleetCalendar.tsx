'use client';

import { Calendar, Clock, Users, MapPin, Radio } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { FleetManagement } from '@/types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { FleetCountdown } from './FleetCountdown';

interface FleetCalendarProps {
  fleets: FleetManagement[];
}

export function FleetCalendar({ fleets }: FleetCalendarProps) {
  if (fleets.length === 0) {
    return (
      <Card>
        <div className="p-8 text-center">
          <Calendar className="mx-auto h-12 w-12 text-foreground-muted" />
          <p className="mt-4 text-foreground-muted">No upcoming fleets scheduled</p>
        </div>
      </Card>
    );
  }

  const nextScheduledFleetId = fleets.find((f) => f.status === 'scheduled')?.id;

  return (
    <div className="space-y-4">
      {fleets.map((fleet) => (
        <FleetCard
          key={fleet.id}
          fleet={fleet}
          isNextFleet={fleet.id === nextScheduledFleetId && fleet.status === 'scheduled'}
        />
      ))}
    </div>
  );
}

function FleetCard({
  fleet,
  isNextFleet = false,
}: {
  fleet: FleetManagement;
  isNextFleet?: boolean;
}) {
  const scheduledDate = parseISO(fleet.scheduled_at);
  const formattedTime = format(scheduledDate, 'HH:mm');

  const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const timezoneAbbr =
    new Date()
      .toLocaleTimeString('en-US', {
        timeZoneName: 'short',
        timeZone: browserTimezone,
      })
      .split(' ')
      .pop() || browserTimezone;

  return (
    <Card
      className={`overflow-hidden transition-all hover:shadow-lg ${
        isNextFleet
          ? 'border-2 border-primary/50 shadow-lg shadow-primary/10'
          : 'hover:border-primary/50'
      }`}
    >
      {/* Next Fleet Countdown Banner - only for the next scheduled fleet */}
      {isNextFleet && (
        <div className="relative overflow-hidden border-b-2 border-primary/30 bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10">
          {/* Animated shine effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-[shimmer_3s_infinite]" />

          <div className="relative flex items-center justify-between gap-4 p-3 px-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary animate-pulse" />
              <span className="text-sm font-semibold text-foreground">Next Fleet</span>
            </div>
            <FleetCountdown targetDate={fleet.scheduled_at} variant="minimal" />
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row">
        {/* Date/Time Section */}
        <div
          className={`flex flex-col items-center justify-center bg-gradient-to-br ${
            isNextFleet ? 'from-primary/20 to-primary/10' : 'from-primary/10 to-primary/5'
          } border-r border-border p-6 sm:w-44`}
        >
          <div className="text-sm font-medium uppercase tracking-wider text-foreground-muted">
            {format(scheduledDate, 'MMM')}
          </div>
          <div className="text-4xl font-bold text-primary my-1">{format(scheduledDate, 'dd')}</div>
          <div className="text-sm font-medium text-foreground-muted uppercase mb-3">
            {format(scheduledDate, 'EEE')}
          </div>

          {fleet.status === 'in_progress' ? (
            <Badge
              variant="success"
              className="bg-success/20 text-success border-success/30 font-semibold"
            >
              In Progress
            </Badge>
          ) : (
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-foreground-muted" />
              <span className="font-semibold text-foreground">{formattedTime}</span>
              <span className="text-xs text-foreground-muted">{timezoneAbbr}</span>
            </div>
          )}
        </div>

        {/* Fleet Details */}
        <div className="flex-1 p-6">
          {/* Fleet Title & Description */}
          <div className="mb-5">
            <h3 className="text-2xl font-bold text-foreground mb-2">
              {fleet.title || fleet.fleet_type_name}{' '}
              {fleet.fleet_type_name && fleet.fleet_type_id && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const element = document.getElementById(`fleet-type-${fleet.fleet_type_id}`);
                    if (element) {
                      const header = element.querySelector('[role="button"]') as HTMLElement;
                      const shipsContainer = element.querySelector('.border-t');
                      const needsExpanding = !shipsContainer;

                      if (header && needsExpanding) {
                        header.click();
                      }

                      setTimeout(
                        () => {
                          const yOffset = -80;
                          const y =
                            element.getBoundingClientRect().top + window.pageYOffset + yOffset;
                          window.scrollTo({ top: y, behavior: 'smooth' });
                        },
                        needsExpanding ? 100 : 0
                      );
                    }
                  }}
                  className="text-foreground-muted font-normal hover:text-primary hover:underline transition-colors cursor-pointer"
                >
                  ({fleet.fleet_type_name})
                </button>
              )}
            </h3>
            {fleet.description && (
              <p className="text-foreground-muted leading-relaxed border-l-2 border-primary/30 pl-3">
                {fleet.description}
              </p>
            )}
          </div>

          {/* Fleet Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <div className="text-xs text-foreground-muted uppercase tracking-wider mb-1">
                  Fleet Commander
                </div>
                <div className="font-semibold text-foreground">{fleet.fc_name}</div>
              </div>
            </div>

            {fleet.staging_system && (
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-primary/10 p-2">
                  <MapPin className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-foreground-muted uppercase tracking-wider mb-1">
                    Staging
                  </div>
                  <div className="font-semibold text-foreground">{fleet.staging_system}</div>
                </div>
              </div>
            )}

            {fleet.comms_channel && (
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-primary/10 p-2">
                  <Radio className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-foreground-muted uppercase tracking-wider mb-1">
                    In-Game Channel
                  </div>
                  <div className="font-semibold text-foreground">{fleet.comms_channel}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
