import type { SrpRequestRow } from '@/lib/queries/srp';
import type { FleetWithRelationsRow, FleetTypeRow, FleetKillRow } from '@/lib/queries/fleets';
import type { DoctrineRow } from '@/lib/queries/doctrines';
import type { BanRow } from '@/lib/queries/bans';
import type { FCRow } from '@/lib/queries/fcs';

export function formatSRPRequest(row: SrpRequestRow) {
  return {
    ...row,
    character_id: Number(row.character_id),
    corporation_id: row.corporation_id ? Number(row.corporation_id) : null,
    killmail_id: row.killmail_id ? Number(row.killmail_id) : null,
    hunter_donations: row.hunter_donations ? Number(row.hunter_donations) : null,
    base_payout_amount: Number(row.base_payout_amount),
    final_payout_amount: Number(row.final_payout_amount),
    processed_by_character_id: row.processed_by_character_id
      ? Number(row.processed_by_character_id)
      : null,
    payment_journal_id: row.payment_journal_id ? Number(row.payment_journal_id) : null,
    payment_amount: row.payment_amount ? Number(row.payment_amount) : null,
    mail_id: row.mail_id ? Number(row.mail_id) : null,
    alliance_id: row.alliance_id ? Number(row.alliance_id) : null,
    is_auto_rejection: row.admin_notes?.includes('[AUTO-REJECTION]') || false,
  };
}

export function formatFleet(fleet: FleetWithRelationsRow) {
  return {
    id: fleet.id,
    scheduled_at: fleet.scheduled_at,
    timezone: fleet.timezone,
    duration_minutes: fleet.duration_minutes,
    fleet_type_id: fleet.fleet_type_id,
    fc_id: fleet.fc_id,
    title: fleet.title,
    description: fleet.description,
    staging_system: fleet.staging_system,
    comms_channel: fleet.comms_channel,
    status: fleet.status,
    actual_start_time: fleet.actual_start_time,
    actual_end_time: fleet.actual_end_time,
    participant_count: fleet.participant_count ?? 0,
    created_at: fleet.created_at,
    updated_at: fleet.updated_at,
    created_by: fleet.created_by ? Number(fleet.created_by) : null,
    updated_by: fleet.updated_by ? Number(fleet.updated_by) : null,
    fleet_type_name: fleet.fleet_type_name,
    fleet_type_description: fleet.fleet_type_description,
    fc_name: fleet.fc_name,
    fc_rank: fleet.fc_rank,
    fc_character_id: Number(fleet.fc_character_id),
  };
}

export function formatDoctrine(doctrine: DoctrineRow) {
  return {
    id: doctrine.id,
    name: doctrine.name,
    ship_type_id: Number(doctrine.ship_type_id),
    ship_name: doctrine.ship_name,
    ship_group_id: doctrine.ship_group_id ? Number(doctrine.ship_group_id) : null,
    ship_group_name: doctrine.ship_group_name,
    high_slots: doctrine.high_slots,
    mid_slots: doctrine.mid_slots,
    low_slots: doctrine.low_slots,
    rig_slots: doctrine.rig_slots,
    subsystem_slots: doctrine.subsystem_slots,
    launcher_hardpoints: doctrine.launcher_hardpoints,
    turret_hardpoints: doctrine.turret_hardpoints,
    cargo_capacity: doctrine.cargo_capacity ? Number(doctrine.cargo_capacity) : null,
    high_slot_modules: doctrine.high_slot_modules,
    mid_slot_modules: doctrine.mid_slot_modules,
    low_slot_modules: doctrine.low_slot_modules,
    rig_modules: doctrine.rig_modules,
    subsystem_modules: doctrine.subsystem_modules,
    drone_bay: doctrine.drone_bay,
    cargo_items: doctrine.cargo_items,
    notes: doctrine.notes,
    is_active: doctrine.is_active,
    display_order: doctrine.display_order,
    created_at: doctrine.created_at,
    updated_at: doctrine.updated_at,
    created_by: doctrine.created_by ? Number(doctrine.created_by) : null,
    updated_by: doctrine.updated_by ? Number(doctrine.updated_by) : null,
  };
}

export function formatBan(ban: BanRow) {
  return {
    id: ban.id,
    name: ban.name,
    esi_id: ban.esi_id ? Number(ban.esi_id) : null,
    type: ban.type,
    bb_banned: ban.bb_banned ?? false,
    xup_banned: ban.xup_banned ?? false,
    hk_banned: ban.hk_banned ?? false,
    banned_by: ban.banned_by,
    reason: ban.reason,
    ban_date: ban.ban_date,
    created_at: ban.created_at,
    updated_at: ban.updated_at,
  };
}

export function formatFleetType(fleetType: FleetTypeRow) {
  return {
    ...fleetType,
    created_by: fleetType.created_by ? Number(fleetType.created_by) : null,
    updated_by: fleetType.updated_by ? Number(fleetType.updated_by) : null,
  };
}

export function formatFleetKill(kill: FleetKillRow) {
  return {
    ...kill,
    killmail_id: Number(kill.killmail_id),
    zkb_location_id: kill.zkb_location_id ? Number(kill.zkb_location_id) : null,
    zkb_total_value: kill.zkb_total_value ? Number(kill.zkb_total_value) : null,
    zkb_fitted_value: kill.zkb_fitted_value ? Number(kill.zkb_fitted_value) : null,
    zkb_dropped_value: kill.zkb_dropped_value ? Number(kill.zkb_dropped_value) : null,
    zkb_destroyed_value: kill.zkb_destroyed_value ? Number(kill.zkb_destroyed_value) : null,
    solar_system_id: kill.solar_system_id ? Number(kill.solar_system_id) : null,
    victim_character_id: kill.victim_character_id ? Number(kill.victim_character_id) : null,
    victim_corporation_id: kill.victim_corporation_id ? Number(kill.victim_corporation_id) : null,
    victim_alliance_id: kill.victim_alliance_id ? Number(kill.victim_alliance_id) : null,
    victim_ship_type_id: kill.victim_ship_type_id ? Number(kill.victim_ship_type_id) : null,
    added_by: kill.added_by ? Number(kill.added_by) : null,
  };
}

export function formatFC(fc: FCRow, adminIds: number[]) {
  return {
    id: fc.id,
    status: fc.status,
    rank: fc.rank,
    main_character_id: Number(fc.main_character_id),
    main_character_name: fc.main_character_name,
    bb_corp_alt_id: fc.bb_corp_alt_id ? Number(fc.bb_corp_alt_id) : null,
    bb_corp_alt_name: fc.bb_corp_alt_name,
    additional_alts: fc.additional_alts,
    notes: fc.notes,
    access_level: fc.access_level,
    created_at: fc.created_at,
    updated_at: fc.updated_at,
    is_admin: adminIds.includes(Number(fc.main_character_id)),
  };
}
