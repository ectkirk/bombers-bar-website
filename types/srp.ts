import type { ParsedKillmailShared } from './index';

export interface ShipInfo {
  type_id: number;
  name: string;
  group_id: number;
  group_name: string;
  payout: number;
  polarized_payout: number | null;
  fc_discretion: boolean;
  notes: string | null;
}

export interface ShipsMap {
  [typeId: number]: ShipInfo;
}

export interface GroupedShips {
  [groupName: string]: Array<{
    type_id: number;
    name: string;
    notes: string | null;
  }>;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  killmail_data: ParsedKillmailShared | null;
  ship_info: ShipInfo | null;
  payout_amount: number;
  requires_fc_approval: boolean;
  is_polarized?: boolean;
}

export interface QueueMailParams {
  mailType: string;
  recipientCharacterId: number;
  payload: Record<string, unknown>;
  retryAfter: Date;
}

export interface PendingMail {
  id: number;
  mail_type: string;
  recipient_character_id: number;
  payload: Record<string, unknown>;
  retry_after: Date;
  attempts: number;
  last_error: string | null;
}

export interface QueueStats {
  total_queued: number;
  ready_to_send: number;
  waiting: number;
}

export interface QueuedMailResult {
  sent: number;
  failed: number;
  retrying: number;
}

interface BaseMailPayload {
  senderCharacterId: number;
  recipientCharacterId: number;
  recipientName?: string;
}

export interface ConfirmationMailPayload extends BaseMailPayload {
  recipientCharacterName: string;
  shipName: string;
  lossDate: string | Date;
  payoutAmount: number;
  killmailUrl: string;
}

export interface RejectionMailPayload {
  mailSenderCharacterId: number;
  rejectedCharacterId: number;
  rejectedCharacterName: string;
  victimCharacterName: string;
  killmailUrl: string;
}

export interface UnapprovedShipMailPayload {
  mailSenderCharacterId: number;
  rejectedCharacterId: number;
  rejectedCharacterName: string;
  shipName: string;
  killmailUrl: string;
}

export interface TooOldRejectionMailPayload extends BaseMailPayload {
  daysSinceKill: number;
  killDate: string;
  killmailUrl: string;
}

export interface DuplicatePendingRejectionMailPayload extends BaseMailPayload {
  killmailUrl: string;
  srpRequestId: number;
}

export interface DuplicatePaidRejectionMailPayload extends BaseMailPayload {
  killmailUrl: string;
  srpRequestId: number;
  paidAmount: number;
  paidDate: Date | string;
}

export interface MultipleKillmailsRejectionMailPayload extends BaseMailPayload {
  totalKillmailLinks: number;
}

export interface ManualDenialMailPayload extends BaseMailPayload {
  denialReason: string;
  killmailUrl: string;
}

export interface ManualApprovalMailPayload extends BaseMailPayload {
  payoutAmount: number;
  shipName: string;
  killmailUrl: string;
}

export type MailPayload =
  | ConfirmationMailPayload
  | RejectionMailPayload
  | UnapprovedShipMailPayload
  | TooOldRejectionMailPayload
  | DuplicatePendingRejectionMailPayload
  | DuplicatePaidRejectionMailPayload
  | MultipleKillmailsRejectionMailPayload
  | ManualDenialMailPayload
  | ManualApprovalMailPayload;
