export interface Character {
  character_id: number;
  character_name: string;
  corporation_id?: number;
  corporation_name?: string;
  alliance_id?: number;
  alliance_name?: string;
}

export interface User extends Character {
  roles: UserRole[];
}

export interface FCInfo {
  fc_id: number;
  status: string;
  rank: string;
  main_character_name: string;
}

export interface ProximityKillmail {
  attackers?: number[];
  fleet_commanders?: FCInfo[];
  killmail_id?: number;
  killmail_time?: string;
  solar_system_id?: number;
  solar_system_name?: string;
  victim_ship_type_id?: number;
  victim_ship_name?: string;
}

export interface ProximityData {
  sourceKillmail?: ProximityKillmail;
  relatedKillmails?: ProximityKillmail[];
  victimAsAttacker?: ProximityKillmail[];
  timeWindow?: { start: string; end: string };
  count?: { related: number; victimAsAttacker: number };
}

export interface FleetProximity {
  fleet_id: number;
  fleet_type_name: string;
  fc_name: string;
  scheduled_at: string;
  duration_minutes: number;
}

export interface KillmailItem {
  item_type_id: number;
  item_type_name?: string | null;
  quantity_destroyed?: number;
  quantity_dropped?: number;
  singleton?: number;
  flag?: number;
}

export interface ESIKillmailItemShared {
  item_type_id: number;
  flag: number;
  quantity_destroyed?: number;
  quantity_dropped?: number;
  singleton: number;
  items?: ESIKillmailItemShared[];
}

export interface ESIKillmailVictimShared {
  character_id?: number;
  corporation_id: number;
  alliance_id?: number;
  faction_id?: number;
  ship_type_id: number;
  damage_taken: number;
  items?: ESIKillmailItemShared[];
}

export interface ESIKillmailAttackerShared {
  character_id?: number;
  corporation_id?: number;
  alliance_id?: number;
  faction_id?: number;
  ship_type_id?: number;
  weapon_type_id?: number;
  damage_done: number;
  final_blow: boolean;
  security_status: number;
}

export interface ESIKillmailShared {
  killmail_id: number;
  killmail_time: string;
  solar_system_id: number;
  moon_id?: number;
  war_id?: number;
  victim: ESIKillmailVictimShared;
  attackers: ESIKillmailAttackerShared[];
}

export interface ParsedKillmailShared {
  killmail_id: number;
  killmail_time: string;
  victim_character_id: number;
  victim_character_name?: string;
  victim_corporation_id: number;
  victim_corporation_name?: string;
  victim_alliance_id: number | null;
  victim_alliance_name?: string | null;
  victim_ship_type_id: number;
  victim_ship_name?: string;
  damage_taken: number;
  items: ESIKillmailItemShared[];
  solar_system_id: number;
  solar_system_name?: string | null;
  attackers_count: number;
  hash?: string;
}

export type UserRole =
  | 'admin'
  | 'Council'
  | 'Accountant'
  | 'OBomberCare'
  | 'FC'
  | 'Election Officer'
  | 'user';

export interface SRPRequest {
  id: number;
  character_id: number;
  character_name: string;
  corporation_id: number | null;
  corporation_name: string | null;
  alliance_id: number | null;
  alliance_name: string | null;
  killmail_id: number | null;
  killmail_hash: string;
  killmail_time: string | null;
  ship_type_id: number | null;
  ship_name: string | null;
  is_polarized: boolean;
  fc_name: string | null;
  fleet_description: string | null;
  solar_system_id: number | null;
  solar_system_name: string | null;
  hunter_donations: number;
  base_payout_amount: number;
  final_payout_amount: number;
  payout_adjusted: boolean;
  adjustment_reason: string | null;
  status: SRPStatus;
  requires_fc_approval: boolean;
  denial_reason: string | null;
  processed_by_character_id: number | null;
  processed_by_character_name: string | null;
  processed_at: string | null;
  payment_journal_id: number | null;
  payment_amount: number | null;
  paid_at: string | null;
  mail_id: number | null;
  mail_subject: string | null;
  mail_body: string | null;
  validation_warnings: string[] | null;
  admin_notes: string | null;
  submitted_at: string;
  created_at: string;
  updated_at: string;
  // Auto-rejection fields joined from processed_mails
  is_auto_rejection?: boolean;
  rejection_type?: 'auto' | 'manual';
  proximity_data?: ProximityData | null;
  fleet_proximity?: FleetProximity | null;
}

export type SRPStatus = 'pending' | 'approved' | 'denied' | 'paid' | 'cancelled';

export type PaymentMethod = 'Contract' | 'Direct';

export interface Fleet {
  id: number;
  name: string;
  fc_character_id: number;
  fc_character_name: string;
  fleet_time: string;
  doctrine: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FleetCommander {
  id: number;
  status: FCStatus;
  rank: FCRank;
  main_character_id: number;
  main_character_name: string;
  bb_corp_alt_id: number | null;
  bb_corp_alt_name: string | null;
  additional_alts: Array<{ character_id: number; character_name: string }>;
  notes: string | null;
  access_level: FCAccessLevel | null;
  is_admin?: boolean;
  created_at?: string;
  updated_at?: string;
}

export type FCRank = 'SFC' | 'JFC' | 'FC' | 'Support';
export type FCStatus = 'Active' | 'Inactive' | 'Banned' | 'Deleted';
export type FCAccessLevel = 'FC' | 'OBomberCare' | 'Accountant' | 'Council' | 'Election Officer';

export interface FleetType {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  display_order: number;
  doctrine_count?: number;
  active_doctrine_count?: number;
  created_at: string;
  updated_at: string;
  created_by?: number;
  updated_by?: number;
}

export interface ModuleItem {
  type_id: number;
  type_name: string;
  name?: string;
  quantity: number;
}

export interface Doctrine {
  id: number;
  name: string;
  ship_type_id: number;
  ship_name: string;
  ship_group_id: number | null;
  ship_group_name: string | null;
  high_slots: number;
  mid_slots: number;
  low_slots: number;
  rig_slots: number;
  subsystem_slots?: number;
  high_slot_modules: ModuleItem[] | string;
  mid_slot_modules: ModuleItem[] | string;
  low_slot_modules: ModuleItem[] | string;
  rig_modules: ModuleItem[] | string;
  subsystem_modules?: ModuleItem[] | string;
  drone_bay?: ModuleItem[] | string;
  cargo_items: ModuleItem[] | string;
  notes: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  created_by?: number;
  updated_by?: number;
}

export interface FleetTypeDoctrine {
  id: number;
  fleet_type_id: number;
  doctrine_id: number;
  created_at: string;
}

export interface FittingImport {
  ship_type_id: number;
  ship_name: string;
  ship_group_id: number;
  ship_group_name: string;
  name: string;
  high_slots: number;
  mid_slots: number;
  low_slots: number;
  rig_slots: number;
  subsystem_slots?: number;
  launcher_hardpoints: number;
  turret_hardpoints: number;
  cargo_capacity: number;
  high_slot_modules: ModuleItem[];
  mid_slot_modules: ModuleItem[];
  low_slot_modules: ModuleItem[];
  rig_modules: ModuleItem[];
  subsystem_modules?: ModuleItem[];
  drone_bay?: ModuleItem[];
  cargo_items: ModuleItem[];
  module_counts: {
    high: number;
    mid: number;
    low: number;
    rig: number;
    subsystem?: number;
    drone?: number;
    cargo: number;
  };
}

export interface WalletTransaction {
  id: number;
  transaction_id: number;
  date: string;
  amount: number;
  balance: number;
  description: string;
  first_party_id: number;
  first_party_name: string | null;
  second_party_id: number;
  second_party_name: string | null;
  ref_type: string;
  context_id: number | null;
  context_id_type: string | null;
  matched_srp_id: number | null;
  created_at: string;
}

export interface WalletJournalEntry {
  id: number;
  division: number;
  date: string;
  ref_type: string;
  amount: number;
  balance: number;
  first_party_id: number | null;
  first_party_name: string | null;
  second_party_id: number | null;
  second_party_name: string | null;
  context_id: number | null;
  context_id_name: string | null;
  reason: string | null;
  description: string | null;
  tax: number | null;
  tax_receiver_id: number | null;
  tax_receiver_name: string | null;
}

export interface Ban {
  id: number;
  name: string;
  esi_id: number | null;
  type: 'Character' | 'Corp' | 'Alliance';
  bb_banned: boolean;
  xup_banned: boolean;
  hk_banned: boolean;
  banned_by: string | null;
  reason: string | null;
  ban_date: string;
  created_at?: string;
  updated_at?: string;
}

export interface ShipType {
  id: number;
  type_id: number;
  type_name: string;
  group_id: number;
  group_name: string;
  base_payout: number;
  polarized_payout: number | null;
  fc_discretion: boolean;
  is_active: boolean;
  notes: string | null;
  created_at?: string;
  updated_at?: string;
  created_by?: number;
  updated_by?: number;
}

export type { PaginatedResponse, PaginationMeta } from './api';

export interface FleetManagement {
  id: number;
  scheduled_at: string;
  timezone: string;
  duration_minutes: number;
  fleet_type_id: number;
  fleet_type_name?: string;
  fleet_type_description?: string;
  fc_id: number;
  fc_name?: string;
  fc_rank?: string;
  fc_character_id?: number;
  title: string | null;
  description: string | null;
  staging_system: string | null;
  comms_channel: string | null;
  status: FleetStatus;
  actual_start_time: string | null;
  actual_end_time: string | null;
  participant_count: number;
  created_at: string;
  updated_at: string;
  created_by: number;
  updated_by: number | null;
}

export type FleetStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface FleetParticipant {
  id: number;
  fleet_id: number;
  character_id: number;
  character_name: string;
  role: string | null;
  added_at: string;
  added_by: number;
  kill_count?: number;
}

export interface FleetKill {
  id: number;
  fleet_id: number;
  killmail_id: number;
  zkill_url: string;
  killmail_hash: string | null;
  hunter_id: number | null;
  hunter_name?: string;
  hunter_role?: string;
  drop_number: number;
  zkb_location_id: number | null;
  zkb_total_value: number | null;
  zkb_fitted_value: number | null;
  zkb_dropped_value: number | null;
  zkb_destroyed_value: number | null;
  kill_time: string | null;
  solar_system_id: number | null;
  victim_character_id: number | null;
  victim_character_name: string | null;
  victim_corporation_id: number | null;
  victim_corporation_name: string | null;
  victim_alliance_id: number | null;
  victim_alliance_name: string | null;
  victim_ship_type_id: number | null;
  victim_ship_name: string | null;
  dropped_items: KillmailItem[] | null;
  enriched_at: string | null;
  enrichment_error: string | null;
  added_at: string;
  added_by: number;
}
