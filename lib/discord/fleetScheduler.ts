import type { FleetManagement } from '@/types';
import type { DiscordEmbed } from '@/types/discord';
import { DISCORD_EMBED_COLORS } from '@/types/discord';
import { env } from '@/lib/config/env';

const BOMBERS_BAR_LOGO_URL = env.DISCORD_LOGO_URL || '/logo.png';
const NPSI_CALENDAR_LINK = env.NPSI_CALENDAR_URL
  ? `\n\nWant more? Check out the [NPSI Calendar](${env.NPSI_CALENDAR_URL})`
  : '';

function formatDiscordTimestamp(date: Date, format: string = 'F'): string {
  const unixSeconds = Math.floor(date.getTime() / 1000);
  return `<t:${unixSeconds}:${format}>`;
}

function formatFleetTime(date: Date): string {
  return `${formatDiscordTimestamp(date, 'f')} (${formatDiscordTimestamp(date, 'R')})`;
}

function formatFleetLineForDiscord(fleet: FleetManagement): string {
  const date = new Date(fleet.scheduled_at);
  const fcName = fleet.fc_name || 'TBD';
  const fleetType = fleet.fleet_type_name || 'Fleet';
  const titleSuffix = fleet.title ? ` - ${fleet.title}` : '';

  return `${formatFleetTime(date)} ${fleetType} w/ ${fcName}${titleSuffix}`;
}

export function buildDailySummaryEmbed(fleets: FleetManagement[]): DiscordEmbed {
  if (fleets.length === 0) {
    return {
      title: 'Upcoming Fleets',
      description: 'No fleets currently scheduled. Check back later!' + NPSI_CALENDAR_LINK,
      color: DISCORD_EMBED_COLORS.GRAY,
      thumbnail: { url: BOMBERS_BAR_LOGO_URL },
    };
  }

  const description = fleets.map(formatFleetLineForDiscord).join('\n') + NPSI_CALENDAR_LINK;

  return {
    title: 'Upcoming Fleets',
    description,
    color: DISCORD_EMBED_COLORS.CYAN,
    thumbnail: { url: BOMBERS_BAR_LOGO_URL },
  };
}

export function buildImminentFleetEmbed(fleet: FleetManagement): DiscordEmbed {
  const date = new Date(fleet.scheduled_at);
  const fcName = fleet.fc_name || 'TBD';
  const fleetType = fleet.fleet_type_name || 'Fleet';

  return {
    title: `Fleet Starting Soon!`,
    description: `**${fleetType}** with **${fcName}**\n${formatFleetTime(date)}${NPSI_CALENDAR_LINK}`,
    color: DISCORD_EMBED_COLORS.ORANGE,
    thumbnail: { url: BOMBERS_BAR_LOGO_URL },
    footer: { text: fleet.title || 'Bombers Bar Fleet' },
  };
}

export function buildFleetStartedEmbed(fleet: FleetManagement): DiscordEmbed {
  const fcName = fleet.fc_name || 'TBD';
  const fleetType = fleet.fleet_type_name || 'Fleet';

  return {
    title: `Fleet Now Live!`,
    description: `**${fleetType}** with **${fcName}** is now in progress!${NPSI_CALENDAR_LINK}`,
    color: DISCORD_EMBED_COLORS.GREEN,
    thumbnail: { url: BOMBERS_BAR_LOGO_URL },
    fields: [
      { name: 'Fleet Type', value: fleetType, inline: true },
      { name: 'FC', value: fcName, inline: true },
      ...(fleet.staging_system
        ? [{ name: 'Staging', value: fleet.staging_system, inline: true }]
        : []),
    ],
    footer: { text: fleet.title || 'Bombers Bar Fleet' },
  };
}

export function buildFleetCreatedEmbed(fleet: {
  title: string | null;
  fleet_type_name: string;
  fc_name: string;
  scheduled_at: string;
}): DiscordEmbed {
  const date = new Date(fleet.scheduled_at);
  const titleLine = fleet.title ? `\n*${fleet.title}*` : '';

  return {
    title: 'New Fleet Scheduled!',
    description: `**${fleet.fleet_type_name}** with **${fleet.fc_name}**\n${formatFleetTime(date)}${titleLine}${NPSI_CALENDAR_LINK}`,
    color: DISCORD_EMBED_COLORS.BLUE,
    thumbnail: { url: BOMBERS_BAR_LOGO_URL },
  };
}

export function buildRoleSignupEmbed(
  fleet: {
    id: number;
    title: string | null;
    fleet_type_name: string;
    fc_name: string;
    scheduled_at: string;
  },
  signupUrl: string
): DiscordEmbed {
  const date = new Date(fleet.scheduled_at);

  return {
    title: `Sign Up for Roles!`,
    description: `**${fleet.fleet_type_name}** with **${fleet.fc_name}**\n${formatFleetTime(date)}\n\n**[Click here to sign up for a role](${signupUrl})**`,
    color: DISCORD_EMBED_COLORS.CYAN,
    thumbnail: { url: BOMBERS_BAR_LOGO_URL },
    fields: [
      {
        name: 'Available Roles',
        value: 'Hunter, BLOPS, Roller, Fuel/Loot Truck, Recon, Links, Joker',
        inline: false,
      },
    ],
    footer: { text: fleet.title || 'Bombers Bar Fleet' },
  };
}
