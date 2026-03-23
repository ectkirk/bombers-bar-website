import type { FleetManagement } from '@/types';
import { extractFleetDisplayInfo } from '@/lib/fleet/formatters';
import { env } from '@/lib/config/env';

const MOTD_CONFIG = {
  faqChannelId: env.MOTD_FAQ_CHANNEL_ID,
  fittingsChannelId: env.MOTD_FITTINGS_CHANNEL_ID,
  skillPlansChannelId: env.MOTD_SKILL_PLANS_CHANNEL_ID,
  discordInviteUrl: env.NEXT_PUBLIC_DISCORD_INVITE_URL,
  faqPageUrl: `${env.NEXT_PUBLIC_BASE_URL}/about#faq`,
  srpEntityId: env.MOTD_SRP_ENTITY_ID,
};

const FLEET_TYPE_COLORS: Record<string, string> = {
  Armada: '#ff00ffff',
  Barracuda: '#ffb2b2b2',
  Habakuk: '#ff007f00',
  Whaling: '#ffff00ff',
  Other: '#ffffff00',
};

function getFleetTypeColor(fleetTypeName: string): string {
  return FLEET_TYPE_COLORS[fleetTypeName] || '#ff00ffff';
}

function formatFleetEntry(fleet: FleetManagement): string {
  const info = extractFleetDisplayInfo(fleet);
  const color = getFleetTypeColor(fleet.fleet_type_name || 'Other');
  return `<font size="14" color="${color}">${info.day}/${info.month} ${info.time} ${info.fleetType} w/ ${info.fcName}${info.titleSuffix}</font>`;
}

export function generateMOTD(fleets: FleetManagement[]): string {
  const header = `<font size="14" color="#bfffffff"></font><font size="14" color="#ffffffff">.<br><b><u>Answers to Everything:</u> 42<br></font><font size="14" color="#ff6868e1"><a href="joinChannel:${MOTD_CONFIG.faqChannelId}">BB: FAQ</a></b></font><font size="14" color="#bfffffff"> + </font><font size="14" color="#ffffe400"><a href="${MOTD_CONFIG.faqPageUrl}">FAQ </a><br></font><font size="14" color="#ff6868e1"><a href="joinChannel:${MOTD_CONFIG.fittingsChannelId}">BB: Fittings</a><br><a href="joinChannel:${MOTD_CONFIG.skillPlansChannelId}">BB: Skill Plans</a><br></font><font size="14" color="#ffffe400"><a href="${MOTD_CONFIG.discordInviteUrl}">Discord</a><br><br></font><font size="14" color="#ffffffff"><b><u>O'Bombercare (SRP):</u><br><br></font><font size="14" color="#ffd98d00"><a href="showinfo:1383//${MOTD_CONFIG.srpEntityId}">Bombers Bar SRP</a></font><font size="14" color="#b3ffffff"> (read bio)<br><br><br></font>`;

  const fleetTypeLegend = `<font size="18" color="#ffffffff"><u>Upcoming Fleets</font><font size="14" color="#ffffffff">:</u> </font><font size="14" color="#ff00ffff">Armada </font><font size="14" color="#ffb2b2b2">Barracuda</font><font size="14" color="#ff00ffff"> </font><font size="14" color="#ff007f00">Habakuk</font><font size="14" color="#ff00ff00"> </font><font size="14" color="#ffff00ff">Whaling </font><font size="14" color="#ffffff00">Other<br><br></font>`;

  let fleetsSection = '';
  if (fleets.length > 0) {
    const fleetEntries = fleets.map(formatFleetEntry).join('<br>');
    fleetsSection = `${fleetEntries}<br><br>`;
  } else {
    fleetsSection = `<font size="14" color="#ff00ffff">No fleets currently scheduled<br><br></font>`;
  }

  const footer = `<font size="14" color="#ffffff00">Want more fleets? DM your favorite FC and ask them to put a fleet on the schedule. Tell them Lord told you to do it :P<br><br></font>`;

  let nextFleetSection = '';
  if (fleets.length > 0) {
    const nextFleet = fleets[0];
    const info = extractFleetDisplayInfo(nextFleet);
    const color = getFleetTypeColor(nextFleet.fleet_type_name || 'Other');
    nextFleetSection = `<font size="24" color="#ffffff00">Next Fleet: </font><font size="24" color="${color}">${info.day}/${info.month} ${info.time} ${info.fleetType} w/ ${info.fcName}${info.titleSuffix}</font>`;
  } else {
    nextFleetSection = `<font size="24" color="#ffffff00">Next Fleet: </font><font size="24" color="#ff00ffff">Fleet when?</font>`;
  }

  return header + fleetTypeLegend + fleetsSection + footer + nextFleetSection;
}

export function generateFleetSection(fleets: FleetManagement[]): string {
  if (fleets.length === 0) {
    return '<font size="14" color="#ff00ffff">No fleets currently scheduled</font>';
  }
  return fleets.map(formatFleetEntry).join('<br>');
}
