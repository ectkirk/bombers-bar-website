import { NextResponse } from 'next/server';
import { withAuth } from '@/lib/api/withAuth';
import { enrichKillmail } from '@/lib/killmail/enrichment';
import { getErrorMessage } from '@/types/api';
import type { AddFleetKillsBatchRequest, FleetKillError } from '@/types/api';
import type { EnrichedKillmailData } from '@/types/killmail';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';
import {
  findFleetById,
  findFleetKills,
  getFleetKillStats,
  findFleetKillByKillmailId,
  findFleetHunterById,
  createFleetKill,
} from '@/lib/queries/fleets';
import type { FleetKillRow } from '@/lib/queries/fleets';
import { formatFleetKill } from '@/lib/api/formatters';
import { ROLE_GROUPS } from '@/lib/auth/permissions';

function extractKillmailId(url: string): number | null {
  const match = url.match(/(?:zkillboard\.com\/kill\/)?(\d+)/);
  return match ? parseInt(match[1]) : null;
}

export const GET = withAuth(async (request) => {
  try {
    const searchParams = request.nextUrl.searchParams;
    const fleetIdParam = searchParams.get('fleet_id');
    const dropNumberParam = searchParams.get('drop_number');
    const hunterIdParam = searchParams.get('hunter_id');

    if (!fleetIdParam) {
      return NextResponse.json(
        { success: false, error: 'Missing required parameter: fleet_id' },
        { status: 400 }
      );
    }

    const fleetId = parseInt(fleetIdParam);

    const fleet = await findFleetById(fleetId);

    if (!fleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    const kills = await findFleetKills(
      fleetId,
      dropNumberParam ? parseInt(dropNumberParam) : undefined,
      hunterIdParam ? parseInt(hunterIdParam) : undefined
    );

    const stats = await getFleetKillStats(fleetId);

    return NextResponse.json({
      success: true,
      kills: kills.map((k) => ({
        ...formatFleetKill(k),
        hunter_name: k.hunter_name ?? null,
        hunter_role: k.hunter_role ?? null,
      })),
      stats: {
        total_kills: stats.total_kills,
        total_value: stats.total_value ? Number(stats.total_value) : 0,
        total_dropped: stats.total_dropped ? Number(stats.total_dropped) : 0,
        total_drops: stats.total_drops,
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to fetch fleet kills', 'FLEET');
  }
});

export const POST = withAuth(async (request, user) => {
  try {
    const body = (await request.json()) as AddFleetKillsBatchRequest;
    const { fleet_id, hunter_id, drop_number, zkill_urls } = body;

    if (
      !fleet_id ||
      drop_number === undefined ||
      drop_number === null ||
      !zkill_urls ||
      !Array.isArray(zkill_urls) ||
      zkill_urls.length === 0
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing required fields: fleet_id, drop_number, zkill_urls (array)',
        },
        { status: 400 }
      );
    }

    const fleet = await findFleetById(fleet_id);

    if (!fleet) {
      return NextResponse.json({ success: false, error: 'Fleet not found' }, { status: 404 });
    }

    const isAdminOrCouncil = user.roles?.some((role) => (ROLE_GROUPS.CAN_MANAGE_FCS as readonly string[]).includes(role));
    const isFleetFC = fleet.fc_character_id && user.character_id === Number(fleet.fc_character_id);

    if (!isAdminOrCouncil && !isFleetFC) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only the fleet FC or Council can add kills' },
        { status: 403 }
      );
    }

    if (hunter_id) {
      const hunter = await findFleetHunterById(hunter_id, fleet_id);

      if (!hunter) {
        return NextResponse.json(
          { success: false, error: 'Hunter not found in this fleet' },
          { status: 404 }
        );
      }
    }

    const insertedKills: ReturnType<typeof formatFleetKill>[] = [];
    const errors: FleetKillError[] = [];

    for (const url of zkill_urls) {
      const killmailId = extractKillmailId(url);

      if (!killmailId) {
        errors.push({ url, error: 'Invalid zkillboard URL format' });
        continue;
      }

      const fullUrl = `https://zkillboard.com/kill/${killmailId}/`;

      try {
        const existing = await findFleetKillByKillmailId(fleet_id, String(killmailId));

        if (existing) {
          errors.push({ url, error: 'Killmail already added to this fleet' });
          continue;
        }

        let enrichedData: EnrichedKillmailData | null = null;
        try {
          enrichedData = await enrichKillmail(killmailId);
        } catch (enrichError: unknown) {
          logger.warn('Failed to enrich killmail', {
            module: 'FLEET',
            killmailId,
            error: getErrorMessage(enrichError),
          });
        }

        let result: FleetKillRow;

        if (enrichedData && !enrichedData.enrichment_error) {
          result = await createFleetKill({
            fleet_id,
            killmail_id: String(killmailId),
            zkill_url: fullUrl,
            killmail_hash: enrichedData.killmail_hash,
            hunter_id: hunter_id ?? null,
            drop_number,
            zkb_location_id: enrichedData.zkb_location_id ?? null,
            zkb_total_value: enrichedData.zkb_total_value
              ? String(Math.round(enrichedData.zkb_total_value))
              : null,
            zkb_fitted_value: enrichedData.zkb_fitted_value
              ? String(Math.round(enrichedData.zkb_fitted_value))
              : null,
            zkb_dropped_value: enrichedData.zkb_dropped_value
              ? String(Math.round(enrichedData.zkb_dropped_value))
              : null,
            zkb_destroyed_value: enrichedData.zkb_destroyed_value
              ? String(Math.round(enrichedData.zkb_destroyed_value))
              : null,
            kill_time: enrichedData.kill_time ? new Date(enrichedData.kill_time) : null,
            solar_system_id: enrichedData.solar_system_id ?? null,
            victim_character_id: enrichedData.victim_character_id
              ? String(enrichedData.victim_character_id)
              : null,
            victim_character_name: enrichedData.victim_character_name ?? null,
            victim_corporation_id: enrichedData.victim_corporation_id ?? null,
            victim_corporation_name: enrichedData.victim_corporation_name ?? null,
            victim_alliance_id: enrichedData.victim_alliance_id ?? null,
            victim_alliance_name: enrichedData.victim_alliance_name ?? null,
            victim_ship_type_id: enrichedData.victim_ship_type_id ?? null,
            victim_ship_name: enrichedData.victim_ship_name ?? null,
            dropped_items: enrichedData.dropped_items ?? null,
            enriched_at: enrichedData.enriched_at ?? new Date(),
            enrichment_error: null,
            added_by: String(user.character_id),
          });
        } else {
          result = await createFleetKill({
            fleet_id,
            killmail_id: String(killmailId),
            zkill_url: fullUrl,
            hunter_id: hunter_id ?? null,
            drop_number,
            enriched_at: new Date(),
            enrichment_error: enrichedData?.enrichment_error || 'Enrichment failed',
            added_by: String(user.character_id),
          });
        }

        insertedKills.push(formatFleetKill(result));
      } catch (error: unknown) {
        errors.push({ url, error: getErrorMessage(error) });
      }
    }

    return NextResponse.json(
      {
        success: true,
        inserted_count: insertedKills.length,
        error_count: errors.length,
        kills: insertedKills,
        errors: errors.length > 0 ? errors : undefined,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to add fleet kills', 'FLEET');
  }
});
