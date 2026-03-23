export interface ESIResponseHeaders {
  'x-esi-error-limit-remain'?: string;
  'x-esi-error-limit-reset'?: string;
  'x-ratelimit-remaining'?: string;
  'x-ratelimit-limit'?: string;
  'x-ratelimit-reset'?: string;
  'x-esi-rate-limit-remain'?: string;
  'x-esi-rate-limit-limit'?: string;
  'x-esi-rate-limit-reset'?: string;
  'x-esi-ratelimit-remaining'?: string;
  'x-esi-ratelimit-limit'?: string;
  'x-esi-ratelimit-reset'?: string;
  'retry-after'?: string;
  [key: string]: string | undefined;
}

export interface ESITypeInfo {
  type_id: number;
  name: string;
  description: string;
  group_id: number;
  market_group_id?: number;
  published: boolean;
  mass?: number;
  volume?: number;
  capacity?: number;
  portion_size?: number;
  packaged_volume?: number;
  icon_id?: number;
  graphic_id?: number;
  radius?: number;
  dogma_attributes?: ESIDogmaAttribute[];
  dogma_effects?: ESIDogmaEffect[];
}

export interface TypeInfoResponse {
  type_id: number;
  type_name: string;
  group_id: number;
  group_name: string;
}

export interface ESIDogmaAttribute {
  attribute_id: number;
  value: number;
}

export interface ESIDogmaEffect {
  effect_id: number;
  is_default: boolean;
}

export interface ESIGroupInfo {
  group_id: number;
  name: string;
  category_id: number;
  published: boolean;
  types: number[];
}

export interface ESICategoryInfo {
  category_id: number;
  name: string;
  published: boolean;
  groups: number[];
}

export interface ESISystemInfo {
  system_id: number;
  name: string;
  constellation_id: number;
  security_status: number;
  security_class?: string;
  star_id?: number;
  stargates?: number[];
  stations?: number[];
  planets?: ESIPlanet[];
}

export interface ESIPlanet {
  planet_id: number;
  moons?: number[];
  asteroid_belts?: number[];
}

export interface ESIResolvedName {
  id: number;
  name: string;
  category:
    | 'agent'
    | 'alliance'
    | 'character'
    | 'constellation'
    | 'corporation'
    | 'faction'
    | 'inventory_type'
    | 'region'
    | 'station'
    | 'solar_system';
}

export interface ESIResolvedIds {
  agents?: { id: number; name: string }[];
  alliances?: { id: number; name: string }[];
  characters?: { id: number; name: string }[];
  constellations?: { id: number; name: string }[];
  corporations?: { id: number; name: string }[];
  factions?: { id: number; name: string }[];
  inventory_types?: { id: number; name: string }[];
  regions?: { id: number; name: string }[];
  stations?: { id: number; name: string }[];
  systems?: { id: number; name: string }[];
}

export interface ESICharacterInfo {
  character_id?: number;
  name: string;
  corporation_id: number;
  alliance_id?: number;
  birthday: string;
  bloodline_id: number;
  description?: string;
  faction_id?: number;
  gender: 'male' | 'female';
  race_id: number;
  security_status?: number;
  title?: string;
}

export interface ESICorporationInfo {
  corporation_id?: number;
  name: string;
  alliance_id?: number;
  ceo_id: number;
  creator_id: number;
  date_founded?: string;
  description?: string;
  faction_id?: number;
  home_station_id?: number;
  member_count: number;
  shares?: number;
  tax_rate: number;
  ticker: string;
  url?: string;
  war_eligible?: boolean;
}

export interface ESIAllianceInfo {
  alliance_id?: number;
  name: string;
  ticker: string;
  creator_corporation_id: number;
  creator_id: number;
  date_founded: string;
  executor_corporation_id?: number;
  faction_id?: number;
}

export interface ESIMailHeader {
  mail_id: number;
  subject: string;
  from: number;
  timestamp: string;
  labels?: number[];
  recipients: ESIMailRecipient[];
  is_read?: boolean;
}

export interface ESIMailRecipient {
  recipient_id: number;
  recipient_type: 'alliance' | 'character' | 'corporation' | 'mailing_list';
}

export interface ESIMailBody {
  body?: string;
  from?: number;
  labels?: number[];
  read?: boolean;
  recipients?: ESIMailRecipient[];
  subject?: string;
  timestamp?: string;
}

export interface ESIMailSendPayload {
  approved_cost?: number;
  body: string;
  recipients: ESIMailRecipient[];
  subject: string;
}

export interface ESIMailLabelsResponse {
  labels?: ESIMailLabel[];
  total_unread_count?: number;
}

export interface ESIMailLabel {
  label_id: number;
  name: string;
  unread_count?: number;
  color?: string;
}

export interface MailHeadersOptions {
  lastMailId?: number;
  labels?: string[];
}

export interface MailJob {
  sendFunction: () => Promise<number>;
  metadata?: Record<string, unknown>;
}

export interface MailResult {
  index: number;
  status: 'success' | 'error';
  result?: number;
  error?: string;
  [key: string]: unknown;
}

export interface ESIKillmail {
  killmail_id: number;
  killmail_time: string;
  solar_system_id: number;
  moon_id?: number;
  war_id?: number;
  victim: ESIKillmailVictim;
  attackers: ESIKillmailAttacker[];
}

export interface ESIKillmailVictim {
  character_id?: number;
  corporation_id: number;
  alliance_id?: number;
  faction_id?: number;
  ship_type_id: number;
  damage_taken: number;
  position?: ESIPosition;
  items?: ESIKillmailItem[];
}

export interface ESIKillmailAttacker {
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

export interface ESIKillmailItem {
  item_type_id: number;
  flag: number;
  quantity_destroyed?: number;
  quantity_dropped?: number;
  singleton: number;
  items?: ESIKillmailItem[]; // Nested items (e.g., in containers)
}

export interface ESIPosition {
  x: number;
  y: number;
  z: number;
}

export interface ZKillboardKillmail {
  killmail_id: number;
  zkb: ZKillboardData;
}

export interface ZKillboardData {
  locationID: number;
  hash: string;
  fittedValue: number;
  droppedValue: number;
  destroyedValue: number;
  totalValue: number;
  points: number;
  npc: boolean;
  solo: boolean;
  awox: boolean;
  labels?: string[];
  href?: string;
}

export interface ESIWalletJournalEntry {
  id: number;
  date: string;
  ref_type: string;
  amount?: number;
  balance?: number;
  context_id?: number;
  context_id_type?:
    | 'structure_id'
    | 'station_id'
    | 'market_transaction_id'
    | 'character_id'
    | 'corporation_id'
    | 'alliance_id'
    | 'eve_system'
    | 'industry_job_id'
    | 'contract_id'
    | 'planet_id'
    | 'system_id'
    | 'type_id';
  description: string;
  first_party_id?: number;
  reason?: string;
  second_party_id?: number;
  tax?: number;
  tax_receiver_id?: number;
}

export interface ESIContract {
  contract_id: number;
  issuer_id: number;
  issuer_corporation_id: number;
  assignee_id: number;
  acceptor_id: number;
  type: 'unknown' | 'item_exchange' | 'auction' | 'courier' | 'loan';
  status:
    | 'outstanding'
    | 'in_progress'
    | 'finished_issuer'
    | 'finished_contractor'
    | 'finished'
    | 'cancelled'
    | 'rejected'
    | 'failed'
    | 'deleted'
    | 'reversed';
  title?: string;
  for_corporation: boolean;
  availability: 'public' | 'personal' | 'corporation' | 'alliance';
  date_issued: string;
  date_expired: string;
  date_accepted?: string;
  date_completed?: string;
  days_to_complete?: number;
  end_location_id?: number;
  start_location_id?: number;
  price?: number;
  reward?: number;
  collateral?: number;
  buyout?: number;
  volume?: number;
}

export interface ESIContractItem {
  record_id: number;
  type_id: number;
  quantity: number;
  is_included: boolean;
  is_singleton: boolean;
  raw_quantity?: number;
}

export interface ESIWalletTransaction {
  client_id: number;
  date: string;
  is_buy: boolean;
  is_personal: boolean;
  journal_ref_id: number;
  location_id: number;
  quantity: number;
  transaction_id: number;
  type_id: number;
  unit_price: number;
}

export interface ESIMetaStatus {
  routes?: ESIRouteStatus[];
  players?: number;
  server_version?: string;
  start_time?: string;
}

export interface ESIRouteStatus {
  method: string;
  route: string;
  endpoint: string;
  status: 'green' | 'yellow' | 'red';
  tags?: string[];
}

export interface ESICompatibilityDates {
  compatibility_dates: string[];
}

export interface ESIChangelog {
  changelog: Record<string, ESIChangelogEntry[]>;
}

export interface ESIChangelogEntry {
  type: string;
  method: string;
  path: string;
  description?: string;
}

export interface ParsedShipInfo {
  type_id: number;
  name: string;
  description: string;
  group_id: number;
  mass: number;
  volume: number;
  capacity: number;
  published: boolean;
  high_slots: number;
  mid_slots: number;
  low_slots: number;
  rig_slots: number;
  subsystem_slots: number;
  launcher_hardpoints: number;
  turret_hardpoints: number;
  cargo_capacity: number;
  dogma_attributes: ESIDogmaAttribute[];
  dogma_effects: ESIDogmaEffect[];
}

export interface CachedShipInfo {
  data: ParsedShipInfo;
  timestamp: number;
}

export interface CachedItemEffects {
  effects: number[];
  timestamp: number;
}

export interface ParsedModule {
  type_id: number;
  type_name: string;
  name?: string;
  quantity: number;
  slot_type?: 'high' | 'mid' | 'low' | 'rig' | 'subsystem' | 'drone' | 'cargo';
}

export interface ParsedFitting {
  ship_type_id: number;
  ship_name: string;
  name: string;
  high_slot_modules: ParsedModule[];
  mid_slot_modules: ParsedModule[];
  low_slot_modules: ParsedModule[];
  rig_modules: ParsedModule[];
  subsystem_modules: ParsedModule[];
  drone_bay: ParsedModule[];
  cargo_items: ParsedModule[];
}

export interface DNASegment {
  typeId: number;
  quantity: number;
}

export interface FittingModuleInput {
  type_id: number;
  quantity: number;
}

export interface ParsedFittingURL {
  ship_type_id: number;
  name: string;
  modules: FittingModuleInput[];
}

export interface CategorizedModule {
  type_id: number;
  type_name: string;
  quantity: number;
}

export interface CategorizedModules {
  high: CategorizedModule[];
  mid: CategorizedModule[];
  low: CategorizedModule[];
  rig: CategorizedModule[];
  subsystem: CategorizedModule[];
  drone: CategorizedModule[];
  cargo: CategorizedModule[];
}

export interface ShipSlotSpecs {
  high_slots?: number;
  mid_slots?: number;
  low_slots?: number;
  rig_slots?: number;
}

export interface DoctrineForLink {
  ship_type_id: number;
  name: string;
  high_slot_modules?: (CategorizedModule | null)[];
  mid_slot_modules?: (CategorizedModule | null)[];
  low_slot_modules?: (CategorizedModule | null)[];
  rig_modules?: (CategorizedModule | null)[];
  drone_bay?: CategorizedModule[];
  cargo_items?: CategorizedModule[];
}

export interface ExtendedCachedItemEffects extends CachedItemEffects {
  attributes: ESIDogmaAttribute[];
  name: string;
}

export interface ParsedAndCategorizedFitting {
  ship_type_id: number;
  name: string;
  high_slot_modules: CategorizedModule[];
  mid_slot_modules: CategorizedModule[];
  low_slot_modules: CategorizedModule[];
  rig_modules: CategorizedModule[];
  subsystem_modules: CategorizedModule[];
  drone_bay: CategorizedModule[];
  cargo_items: CategorizedModule[];
}

export interface DatabaseFormattedFitting {
  high_slot_modules: (CategorizedModule | null)[];
  mid_slot_modules: (CategorizedModule | null)[];
  low_slot_modules: (CategorizedModule | null)[];
  rig_modules: (CategorizedModule | null)[];
  subsystem_modules: CategorizedModule[];
  drone_bay: CategorizedModule[];
  cargo_items: CategorizedModule[];
}

export interface ESIErrorResponse {
  error: string;
  timeout?: number;
  sso_status?: number;
}

export interface ESIError extends Error {
  response?: {
    status: number;
    data?: ESIErrorResponse;
    headers?: ESIResponseHeaders;
  };
  code?: string;
}

export interface MailSpamErrorDetails {
  isMailSpam: true;
  retryAfterMs: number;
  retryAfterDate: Date;
  retryAfterSeconds: string;
  retryAfterMinutes: string;
}

export interface ESIRequestOptions {
  accessToken?: string | null;
  params?: Record<string, string | number | boolean>;
  data?: unknown;
  timeout?: number;
  maxRetries?: number;
  skipRetry?: boolean;
}

export function isESIError(error: unknown): error is ESIError {
  return error instanceof Error && 'response' in error;
}

export function hasESIResponse(
  error: unknown
): error is {
  response: { status: number; data?: ESIErrorResponse; headers?: ESIResponseHeaders };
} {
  return (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    typeof (error as { response?: unknown }).response === 'object' &&
    (error as { response: { status?: unknown } }).response !== null &&
    typeof (error as { response: { status?: unknown } }).response.status === 'number'
  );
}
