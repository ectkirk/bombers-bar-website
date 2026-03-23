export interface ApiError {
  error: string;
  message?: string;
  details?: unknown;
}

export function getErrorMessage(error: unknown, fallback = 'Unknown error'): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return fallback;
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  limit?: number;
  offset?: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export type SortDirection = 'asc' | 'desc';

export interface SortParams {
  sortBy?: string;
  sortOrder?: SortDirection;
}

export interface FilterParams {
  search?: string;
  status?: string;
  type?: string;
  startDate?: string;
  endDate?: string;
}

export interface CreateBanRequest {
  name: string;
  esi_id?: number | null;
  type: 'Character' | 'Corp' | 'Alliance';
  bb_banned?: boolean;
  xup_banned?: boolean;
  hk_banned?: boolean;
  banned_by?: string;
  reason?: string;
  ban_date?: string;
}

export interface UpdateBanRequest {
  id: number;
  name?: string;
  esi_id?: number | null;
  type?: 'Character' | 'Corp' | 'Alliance';
  bb_banned?: boolean;
  xup_banned?: boolean;
  hk_banned?: boolean;
  banned_by?: string;
  reason?: string;
  ban_date?: string;
}

export interface FCAdditionalAlt {
  character_id: number;
  character_name: string;
}

export interface CreateFCRequest {
  status: 'Active' | 'Inactive' | 'Banned' | 'Deleted';
  rank: 'SFC' | 'JFC' | 'FC' | 'Support';
  main_character_id: number;
  main_character_name: string;
  bb_corp_alt_id?: number | null;
  bb_corp_alt_name?: string | null;
  additional_alts?: FCAdditionalAlt[];
  notes?: string;
  access_level?: 'FC' | 'OBomberCare' | 'Accountant' | 'Council' | 'Election Officer' | null;
}

export interface UpdateFCRequest {
  id: number;
  status?: 'Active' | 'Inactive' | 'Banned' | 'Deleted';
  rank?: 'SFC' | 'JFC' | 'FC' | 'Support';
  main_character_id?: number;
  main_character_name?: string;
  bb_corp_alt_id?: number | null;
  bb_corp_alt_name?: string | null;
  additional_alts?: FCAdditionalAlt[];
  notes?: string;
  access_level?: 'FC' | 'OBomberCare' | 'Accountant' | 'Council' | 'Election Officer' | null;
}

export interface CreateFleetRequest {
  scheduled_at: string;
  timezone?: string;
  duration_minutes?: number;
  fleet_type_id: number;
  fc_id: number;
  title?: string;
  description?: string;
  staging_system?: string;
  comms_channel?: string;
}

export interface UpdateFleetRequest {
  id: number;
  scheduled_at?: string;
  timezone?: string;
  duration_minutes?: number;
  fleet_type_id?: number;
  fc_id?: number;
  title?: string;
  description?: string;
  staging_system?: string;
  comms_channel?: string;
  status?: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  actual_start_time?: string;
  actual_end_time?: string;
  participant_count?: number;
}

export interface AddFleetKillRequest {
  fleet_id: number;
  zkill_url: string;
  hunter_id?: number;
  drop_number?: number;
}

export interface UpdateFleetKillRequest {
  id: number;
  hunter_id?: number | null;
  drop_number?: number;
}

export interface AddFleetKillsBatchRequest {
  fleet_id: number;
  hunter_id?: number;
  drop_number: number;
  zkill_urls: string[];
}

export interface FleetKillError {
  url: string;
  error: string;
}

export interface AddFleetParticipantRequest {
  fleet_id: number;
  character_id: number;
  character_name: string;
  role?: string;
}

export interface DoctrineModuleItem {
  type_id: number;
  type_name: string;
  name?: string;
  quantity: number;
}

export interface CreateDoctrineRequest {
  name: string;
  ship_type_id: number;
  ship_name: string;
  ship_group_id?: number;
  ship_group_name?: string;
  high_slots?: number;
  mid_slots?: number;
  low_slots?: number;
  rig_slots?: number;
  subsystem_slots?: number;
  high_slot_modules?: DoctrineModuleItem[];
  mid_slot_modules?: DoctrineModuleItem[];
  low_slot_modules?: DoctrineModuleItem[];
  rig_modules?: DoctrineModuleItem[];
  subsystem_modules?: DoctrineModuleItem[];
  drone_bay?: DoctrineModuleItem[];
  cargo_items?: DoctrineModuleItem[];
  notes?: string;
  is_active?: boolean;
  display_order?: number;
}

export interface UpdateDoctrineRequest extends Partial<CreateDoctrineRequest> {
  id: number;
}

export interface CreateFleetTypeRequest {
  name: string;
  description?: string;
  is_active?: boolean;
  display_order?: number;
}

export interface UpdateFleetTypeRequest extends Partial<CreateFleetTypeRequest> {
  id: number;
}

export interface CreateShipTypeRequest {
  type_id: number;
  type_name: string;
  group_id: number;
  group_name: string;
  base_payout: number;
  polarized_payout?: number | null;
  fc_discretion?: boolean;
  is_active?: boolean;
  notes?: string;
}

export interface UpdateShipTypeRequest extends Partial<CreateShipTypeRequest> {
  id: number;
}

export interface ProcessSRPRequest {
  id: number;
  action: 'approve' | 'deny' | 'pay';
  denial_reason?: string;
  adjustment_reason?: string;
  final_payout_amount?: number;
  admin_notes?: string;
}

export interface MailRecipient {
  recipient_id: number;
  recipient_type: 'character' | 'corporation' | 'alliance' | 'mailing_list';
}

export interface SendMailRequest {
  subject: string;
  body: string;
  recipients: MailRecipient[];
}

export type RequestBody = unknown;

export interface LegacyServerlessResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { end(): void };
}

export interface AuthenticatedUser {
  character_id: number;
  character_name: string;
  corporation_id?: number;
  corporation_name?: string;
  alliance_id?: number;
  alliance_name?: string;
  roles: string[];
  access_token?: string;
  refresh_token?: string;
}

export interface AuthVerifyResult {
  authenticated: boolean;
  user?: AuthenticatedUser;
  error?: string;
}

export interface ESIStatusResponse {
  status: 'online' | 'degraded' | 'offline';
  players?: number;
  criticalRoutes: {
    route: string;
    status: 'green' | 'yellow' | 'red';
  }[];
  timestamp: string;
}

export interface SystemStatusResponse {
  database: {
    connected: boolean;
    latency?: number;
  };
  esi: ESIStatusResponse;
  mailer: {
    configured: boolean;
    characterId?: number;
  };
  uptime: number;
  timestamp: string;
}

export interface NavItem {
  label: string;
  href?: string;
  roles?: string[];
  children?: NavItem[];
  icon?: string;
}

export interface JournalResult {
  saved: number;
  skipped: number;
}

export interface ReconciliationResult {
  reconciled: number;
  errors: number;
}

export interface DivisionResult {
  saved: number;
  skipped: number;
  error?: string;
}

export interface WalletReconciliationResult {
  journalSaved: number;
  paymentsReconciled: number;
  divisions: Record<string, DivisionResult>;
}

export interface PublicFleetWithRelations {
  id: number;
  scheduled_at: Date;
  timezone: string | null;
  duration_minutes: number | null;
  fleet_type_id: number;
  fc_id: number;
  title: string | null;
  description: string | null;
  staging_system: string | null;
  comms_channel: string | null;
  status: string | null;
  actual_start_time: Date | null;
  actual_end_time: Date | null;
  participant_count: number | null;
  created_at: Date | null;
  updated_at: Date | null;
  created_by: bigint | null;
  updated_by: bigint | null;
  fleet_types: {
    name: string;
    description: string | null;
  };
  fleet_commanders: {
    main_character_name: string;
    rank: string;
  };
}

export interface FleetTypeWithDoctrines {
  fleet_type_id: number;
  fleet_type_name: string;
  fleet_type_description: string | null;
  fleet_type_order: number;
  doctrines: import('./index').Doctrine[];
}

export interface FleetsResponse {
  success: boolean;
  fleets: import('./index').FleetManagement[];
}

export interface DoctrinesResponse {
  success: boolean;
  fleet_types: FleetTypeWithDoctrines[];
}

export interface SRPShipTypePublic {
  type_name: string;
  group_name: string;
  base_payout: number;
  polarized_payout: number | null;
  fc_discretion: boolean;
  notes: string | null;
}

export interface SRPConfigResponse {
  success: boolean;
  ship_types: SRPShipTypePublic[];
}

export interface VerifyResponse {
  user: import('./index').User;
  authenticated: boolean;
}

export interface SRPListParams {
  page?: number;
  pageSize?: number;
  status?: import('./index').SRPStatus | 'all';
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  search?: string;
}

export interface SRPUpdateRequest {
  status?: import('./index').SRPStatus;
  payout_amount?: number;
  reject_reason?: string;
  notes?: string;
  payment_method?: import('./index').PaymentMethod;
}

export interface SRPStats {
  total_requests: number;
  pending: number;
  approved: number;
  rejected: number;
  paid: number;
  total_payout: number;
}

export type BanType = 'bb' | 'xup' | 'hk';
export type BanTypeOrAll = BanType | 'all';

export interface BanRecord {
  id: number;
  name: string;
  esi_id: number | null;
  type: string;
  bb_banned: boolean;
  xup_banned: boolean;
  hk_banned: boolean;
  banned_by: string | null;
  reason: string | null;
  ban_date: Date;
  created_at: Date;
  updated_at: Date;
}

export interface AddBanData {
  name: string;
  esiId?: number | null;
  type: string;
  bbBanned?: boolean;
  xupBanned?: boolean;
  hkBanned?: boolean;
  bannedBy?: string | null;
  reason?: string | null;
  banDate?: Date;
}

export interface FleetStatusUpdateResult {
  success: boolean;
  updated: number;
  started: number;
  completed: number;
  imminentAlerts?: number;
  dailySummarySent?: boolean;
}

export interface ValidatedPagination {
  page: number;
  limit: number;
}

export interface SimpleValidationResult {
  valid: boolean;
  error?: string;
}

export interface CookieOptions {
  path?: string;
  domain?: string;
  maxAge?: number;
  expires?: Date;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none';
}

export interface AuthCookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
  maxAge: number;
  path: string;
  expires?: Date;
}

export interface MailHeader {
  mail_id: number;
  from: number;
  subject: string;
  timestamp: string;
  labels?: number[];
  recipients?: Array<{ recipient_id: number; recipient_type: string }>;
}

export interface MailError {
  mail_id: number;
  subject: string;
  error: string;
}

export interface MailProcessingResult {
  processed: number;
  created: number;
  skipped: number;
  errors: MailError[];
}

export interface MailBatchItem {
  queueId: number;
  mailType: string;
  recipientId: number;
  attempts: number;
  sendFunction: () => Promise<number>;
}

export interface MailSendResult {
  status: 'success' | 'error';
  error?: string | Error;
}

export interface SpamError {
  isMailSpam: boolean;
  retryAfterMs: number;
  retryAfterDate: Date;
  retryAfterSeconds: string;
  retryAfterMinutes: string;
}

export interface ErrorResponseBody {
  error: string;
  details?: string;
  stack?: string;
}

export interface PageMetadataOptions {
  title: string;
  description: string;
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
}

export interface RedirectPageOptions {
  title: string;
  heading: string;
  message: string;
  redirectUrl?: string;
  redirectDelay?: number;
  useScript?: boolean;
}

export interface CronResults {
  success: boolean;
  processed: number;
  created: number;
  skipped: number;
  errors: Array<{ mail_id: number; subject?: string; error: string }>;
  duration_ms: number;
  esiHealth: {
    status: string;
    warnings: string[];
  } | null;
  journalEntriesSaved: number;
  paymentsReconciled: number;
  reconciliationError: string | null;
  message?: string;
}

export interface ESIShipInfo {
  name: string;
  group_id: number;
  high_slots: number;
  mid_slots: number;
  low_slots: number;
  rig_slots: number;
  subsystem_slots?: number;
  launcher_hardpoints: number;
  turret_hardpoints: number;
  cargo_capacity: number;
}

export interface JWTPayload {
  character_id: number;
  character_name: string;
  roles?: string[];
  iat?: number;
}

export interface ESIHealthStatus {
  esi_status: string;
  message: string;
  compatibility_date: string | null;
  critical_routes: Array<{
    route: string;
    status: string;
  }>;
  last_checked: string | null;
}

export interface DatabasePoolStatus {
  database: {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
    isConnected: boolean;
  };
  timestamp: string;
}

export interface Resource {
  title: string;
  filename: string;
  is_private: boolean;
}

export interface ProcessedMail {
  mail_id: number;
  from_character_id: number;
  sender_name: string;
  subject: string;
  mail_timestamp: string;
  processed_at: string;
  status: string;
  srp_request_id: number | null;
  error_message: string | null;
}

export interface ProcessedMailDetail extends ProcessedMail {
  mail_body?: string;
  mail_header?: Record<string, unknown>;
  killmail_data?: { killmail_id?: number; [key: string]: unknown };
}

export interface AuthState {
  user: import('./index').User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: import('./index').User | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
  hasRole: (role: import('./index').UserRole | import('./index').UserRole[]) => boolean;
  hasAnyRole: (roles: import('./index').UserRole[]) => boolean;
}

export interface ValidatedMail {
  mailHeader: MailHeader;
  mailBody: string;
  validation: import('./srp').ValidationResult;
}

export interface MailBanEntry {
  name: string;
  esi_id: number | null;
  type: string;
  reason: string | null;
}

export interface BannedMail {
  mailHeader: MailHeader;
  bannedEntry: MailBanEntry;
}

export interface NotSrpMail {
  mailHeader: MailHeader;
  mailBody: string;
}

export interface MultipleKillmailMail {
  mailHeader: MailHeader;
  mailBody: string;
  rejectionReason: string;
}

export interface ErrorMail {
  mailHeader: MailHeader;
  mailBody: string;
  error: string;
}

import type { KillmailItem } from './index';
export type { KillmailItem } from './index';

export interface KillmailData {
  killmail_id: number;
  killmail_time: string;
  hash?: string;
  victim_character_id?: number;
  victim_character_name?: string;
  victim_corporation_id?: number;
  victim_corporation_name?: string;
  victim_alliance_id?: number | null;
  victim_alliance_name?: string | null;
  victim_ship_type_id?: number;
  victim_ship_name?: string;
  solar_system_id?: number;
  solar_system_name?: string | null;
  items?: KillmailItem[];
}

export interface GroupedShipGroup {
  ship_group_name: string;
  ships: Map<string, import('./index').Doctrine[]>;
}

export interface CharacterLookup {
  id: number;
  name: string;
}

export interface FCFeedbackFC {
  id: number;
  main_character_name: string;
  rank: string;
}

export interface FCFeedbackFleetData {
  fleet_type_name: string;
  fc_name: string;
  scheduled_at: string;
  duration_minutes: number | null;
}

export interface ParsedFitting {
  name: string;
  fittingLink: string;
  imported?: import('./index').FittingImport;
  doctrineName: string;
  customDoctrineName?: string;
  status: 'pending' | 'importing' | 'imported' | 'error';
  error?: string;
}

export interface DoctrinePayload {
  name: string;
  ship_type_id: number;
  ship_name: string;
  ship_group_id: number;
  ship_group_name: string;
  high_slots: number;
  mid_slots: number;
  low_slots: number;
  rig_slots: number;
  subsystem_slots: number;
  high_slot_modules: import('./index').FittingImport['high_slot_modules'];
  mid_slot_modules: import('./index').FittingImport['mid_slot_modules'];
  low_slot_modules: import('./index').FittingImport['low_slot_modules'];
  rig_modules: import('./index').FittingImport['rig_modules'];
  subsystem_modules: import('./index').FittingImport['subsystem_modules'];
  drone_bay: import('./index').FittingImport['drone_bay'];
  cargo_items: import('./index').FittingImport['cargo_items'];
  notes: string | null;
}
