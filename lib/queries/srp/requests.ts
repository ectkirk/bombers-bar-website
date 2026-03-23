import { query, queryOne, queryRaw } from '../../db';

export interface SrpRequestRow {
  id: number;
  character_id: bigint;
  character_name: string;
  corporation_id: bigint | null;
  corporation_name: string | null;
  alliance_id: bigint | null;
  alliance_name: string | null;
  killmail_id: bigint | null;
  killmail_hash: string;
  killmail_time: Date;
  ship_type_id: number | null;
  ship_name: string | null;
  is_polarized: boolean | null;
  fc_name: string | null;
  fleet_description: string | null;
  solar_system_id: number | null;
  solar_system_name: string | null;
  hunter_donations: bigint | null;
  base_payout_amount: bigint;
  final_payout_amount: bigint;
  payout_adjusted: boolean | null;
  adjustment_reason: string | null;
  status: string;
  requires_fc_approval: boolean | null;
  denial_reason: string | null;
  processed_by_character_id: bigint | null;
  processed_by_character_name: string | null;
  processed_at: Date | null;
  payment_journal_id: bigint | null;
  payment_amount: bigint | null;
  paid_at: Date | null;
  mail_id: bigint | null;
  mail_subject: string | null;
  mail_body: string | null;
  validation_warnings: string[] | null;
  admin_notes: string | null;
  submitted_at: Date | null;
  created_at: Date | null;
  updated_at: Date | null;
  proximity_data: unknown | null;
}

const SRP_REQUEST_COLUMNS = `
  id, character_id, character_name, corporation_id, corporation_name,
  alliance_id, alliance_name, killmail_id, killmail_hash, killmail_time,
  ship_type_id, ship_name, is_polarized, fc_name, fleet_description,
  solar_system_id, solar_system_name, hunter_donations, base_payout_amount,
  final_payout_amount, payout_adjusted, adjustment_reason, status,
  requires_fc_approval, denial_reason, processed_by_character_id,
  processed_by_character_name, processed_at, payment_journal_id,
  payment_amount, paid_at, mail_id, mail_subject, mail_body,
  validation_warnings, admin_notes, submitted_at, created_at, updated_at,
  proximity_data
`;

export interface SrpRequestFilters {
  status?: string;
  characterId?: bigint;
  killmailId?: bigint;
  search?: string;
}

export interface SrpRequestPagination {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
}

export async function findSrpRequests(
  filters: SrpRequestFilters,
  pagination: SrpRequestPagination
): Promise<{ rows: SrpRequestRow[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (filters.status && filters.status !== 'all') {
    conditions.push(`status = $${paramIndex++}`);
    params.push(filters.status);
  }

  if (filters.characterId) {
    conditions.push(`character_id = $${paramIndex++}`);
    params.push(filters.characterId);
  }

  if (filters.killmailId) {
    conditions.push(`killmail_id = $${paramIndex++}`);
    params.push(filters.killmailId);
  }

  if (filters.search) {
    const numericSearch = parseInt(filters.search);
    if (!isNaN(numericSearch)) {
      conditions.push(`(
        id = $${paramIndex} OR
        killmail_id = $${paramIndex} OR
        character_name ILIKE $${paramIndex + 1} OR
        ship_name ILIKE $${paramIndex + 1} OR
        solar_system_name ILIKE $${paramIndex + 1}
      )`);
      params.push(numericSearch, `%${filters.search}%`);
      paramIndex += 2;
    } else {
      conditions.push(`(
        character_name ILIKE $${paramIndex} OR
        ship_name ILIKE $${paramIndex} OR
        solar_system_name ILIKE $${paramIndex}
      )`);
      params.push(`%${filters.search}%`);
      paramIndex++;
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const allowedSortColumns = [
    'submitted_at',
    'character_name',
    'ship_name',
    'solar_system_name',
    'final_payout_amount',
    'status',
  ];
  const sortColumn = allowedSortColumns.includes(pagination.sortBy || '')
    ? pagination.sortBy
    : 'submitted_at';
  const sortDir = pagination.sortDirection === 'asc' ? 'ASC' : 'DESC';

  const offset = (pagination.page - 1) * pagination.pageSize;

  const [rows, countResult] = await Promise.all([
    query<SrpRequestRow>(
      `SELECT ${SRP_REQUEST_COLUMNS}
       FROM bb.srp_requests
       ${whereClause}
       ORDER BY ${sortColumn} ${sortDir}
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, pagination.pageSize, offset]
    ),
    query<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM bb.srp_requests ${whereClause}`,
      params
    ),
  ]);

  return {
    rows,
    total: parseInt(countResult[0]?.count || '0', 10),
  };
}

export async function findSrpRequestById(id: number): Promise<SrpRequestRow | null> {
  return queryOne<SrpRequestRow>(
    `SELECT ${SRP_REQUEST_COLUMNS} FROM bb.srp_requests WHERE id = $1`,
    [id]
  );
}

export async function findSrpRequestByKillmailId(
  killmailId: bigint
): Promise<SrpRequestRow | null> {
  return queryOne<SrpRequestRow>(
    `SELECT ${SRP_REQUEST_COLUMNS} FROM bb.srp_requests WHERE killmail_id = $1`,
    [killmailId]
  );
}

export async function findApprovedSrpRequestById(id: number): Promise<SrpRequestRow | null> {
  return queryOne<SrpRequestRow>(
    `SELECT ${SRP_REQUEST_COLUMNS} FROM bb.srp_requests WHERE id = $1 AND status = 'approved'`,
    [id]
  );
}

export interface CreateSrpRequestData {
  character_id: bigint;
  character_name: string;
  corporation_id?: bigint | null;
  corporation_name?: string | null;
  alliance_id?: bigint | null;
  alliance_name?: string | null;
  killmail_id?: bigint | null;
  killmail_hash: string;
  killmail_time: Date;
  ship_type_id?: number | null;
  ship_name: string;
  is_polarized?: boolean;
  solar_system_id?: number | null;
  solar_system_name?: string | null;
  hunter_donations?: bigint;
  base_payout_amount: bigint;
  final_payout_amount: bigint;
  payout_adjusted?: boolean;
  status: string;
  requires_fc_approval?: boolean;
  denial_reason?: string | null;
  mail_id?: bigint | null;
  mail_subject?: string | null;
  mail_body?: string | null;
  validation_warnings?: string[];
  admin_notes?: string | null;
  proximity_data?: unknown | null;
  submitted_at?: Date;
}

export async function createSrpRequest(data: CreateSrpRequestData): Promise<SrpRequestRow> {
  const result = await queryOne<SrpRequestRow>(
    `INSERT INTO bb.srp_requests (
      character_id, character_name, corporation_id, corporation_name,
      alliance_id, alliance_name, killmail_id, killmail_hash, killmail_time,
      ship_type_id, ship_name, is_polarized, solar_system_id, solar_system_name,
      hunter_donations, base_payout_amount, final_payout_amount, payout_adjusted,
      status, requires_fc_approval, denial_reason, mail_id, mail_subject,
      mail_body, validation_warnings, admin_notes, proximity_data, submitted_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
      $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, COALESCE($28, NOW())
    )
    RETURNING ${SRP_REQUEST_COLUMNS}`,
    [
      data.character_id,
      data.character_name,
      data.corporation_id ?? null,
      data.corporation_name ?? null,
      data.alliance_id ?? null,
      data.alliance_name ?? null,
      data.killmail_id ?? null,
      data.killmail_hash,
      data.killmail_time,
      data.ship_type_id ?? null,
      data.ship_name,
      data.is_polarized ?? false,
      data.solar_system_id ?? null,
      data.solar_system_name ?? null,
      data.hunter_donations ?? 0,
      data.base_payout_amount,
      data.final_payout_amount,
      data.payout_adjusted ?? false,
      data.status,
      data.requires_fc_approval ?? false,
      data.denial_reason ?? null,
      data.mail_id ?? null,
      data.mail_subject ?? null,
      data.mail_body ?? null,
      data.validation_warnings ?? [],
      data.admin_notes ?? null,
      data.proximity_data ? JSON.stringify(data.proximity_data) : null,
      data.submitted_at ?? null,
    ]
  );

  if (!result) {
    throw new Error('Failed to create SRP request');
  }

  return result;
}

export interface UpdateSrpRequestData {
  status?: string;
  final_payout_amount?: bigint;
  payout_adjusted?: boolean;
  denial_reason?: string;
  processed_by_character_id?: bigint;
  processed_by_character_name?: string;
  processed_at?: Date;
  payment_amount?: bigint;
  paid_at?: Date;
}

export async function updateSrpRequest(
  id: number,
  data: UpdateSrpRequestData
): Promise<SrpRequestRow | null> {
  const updates: string[] = [];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (data.status !== undefined) {
    updates.push(`status = $${paramIndex++}`);
    params.push(data.status);
  }
  if (data.final_payout_amount !== undefined) {
    updates.push(`final_payout_amount = $${paramIndex++}`);
    params.push(data.final_payout_amount);
  }
  if (data.payout_adjusted !== undefined) {
    updates.push(`payout_adjusted = $${paramIndex++}`);
    params.push(data.payout_adjusted);
  }
  if (data.denial_reason !== undefined) {
    updates.push(`denial_reason = $${paramIndex++}`);
    params.push(data.denial_reason);
  }
  if (data.processed_by_character_id !== undefined) {
    updates.push(`processed_by_character_id = $${paramIndex++}`);
    params.push(data.processed_by_character_id);
  }
  if (data.processed_by_character_name !== undefined) {
    updates.push(`processed_by_character_name = $${paramIndex++}`);
    params.push(data.processed_by_character_name);
  }
  if (data.processed_at !== undefined) {
    updates.push(`processed_at = $${paramIndex++}`);
    params.push(data.processed_at);
  }
  if (data.payment_amount !== undefined) {
    updates.push(`payment_amount = $${paramIndex++}`);
    params.push(data.payment_amount);
  }
  if (data.paid_at !== undefined) {
    updates.push(`paid_at = $${paramIndex++}`);
    params.push(data.paid_at);
  }

  updates.push(`updated_at = NOW()`);

  if (updates.length === 1) {
    return findSrpRequestById(id);
  }

  params.push(id);

  return queryOne<SrpRequestRow>(
    `UPDATE bb.srp_requests
     SET ${updates.join(', ')}
     WHERE id = $${paramIndex}
     RETURNING ${SRP_REQUEST_COLUMNS}`,
    params
  );
}

export async function approveSrpRequest(
  id: number,
  processedByCharacterId: bigint,
  processedByCharacterName: string,
  payoutAmount?: bigint
): Promise<SrpRequestRow | null> {
  const existing = await findSrpRequestById(id);
  if (!existing) return null;

  const params: unknown[] = [];
  let paramIndex = 1;

  let updateClause = `status = 'approved', processed_at = NOW(),
    processed_by_character_id = $${paramIndex++},
    processed_by_character_name = $${paramIndex++}`;
  params.push(processedByCharacterId, processedByCharacterName);

  if (payoutAmount !== undefined) {
    updateClause += `, final_payout_amount = $${paramIndex++}`;
    params.push(payoutAmount);

    if (existing.base_payout_amount !== payoutAmount) {
      updateClause += `, payout_adjusted = true`;
    }
  }

  params.push(id);

  return queryOne<SrpRequestRow>(
    `UPDATE bb.srp_requests
     SET ${updateClause}, updated_at = NOW()
     WHERE id = $${paramIndex}
     RETURNING ${SRP_REQUEST_COLUMNS}`,
    params
  );
}

export async function denySrpRequest(
  id: number,
  processedByCharacterId: bigint,
  processedByCharacterName: string,
  denialReason: string
): Promise<SrpRequestRow | null> {
  return queryOne<SrpRequestRow>(
    `UPDATE bb.srp_requests
     SET status = 'denied', denial_reason = $1, processed_at = NOW(),
         processed_by_character_id = $2, processed_by_character_name = $3,
         updated_at = NOW()
     WHERE id = $4
     RETURNING ${SRP_REQUEST_COLUMNS}`,
    [denialReason, processedByCharacterId, processedByCharacterName, id]
  );
}

export async function markSrpRequestPaid(id: number): Promise<SrpRequestRow | null> {
  const existing = await findApprovedSrpRequestById(id);
  if (!existing) return null;

  return queryOne<SrpRequestRow>(
    `UPDATE bb.srp_requests
     SET status = 'paid', payment_amount = final_payout_amount, paid_at = NOW(),
         updated_at = NOW()
     WHERE id = $1
     RETURNING ${SRP_REQUEST_COLUMNS}`,
    [id]
  );
}

export async function reopenSrpRequest(
  id: number,
  reopenedByCharacterName: string
): Promise<SrpRequestRow | null> {
  return queryOne<SrpRequestRow>(
    `UPDATE bb.srp_requests
     SET status = 'pending', denial_reason = NULL, is_auto_rejection = false,
         processed_at = NULL, processed_by_character_id = NULL, processed_by_character_name = NULL,
         admin_notes = COALESCE(admin_notes, '') || E'\n[Reopened by ' || $1 || ' at ' || NOW()::text || ']',
         updated_at = NOW()
     WHERE id = $2 AND status = 'denied'
     RETURNING ${SRP_REQUEST_COLUMNS}`,
    [reopenedByCharacterName, id]
  );
}

export interface PendingSrpRequestRow {
  id: number;
  character_id: bigint;
  final_payout_amount: bigint;
  killmail_id: bigint | null;
}

export async function findApprovedSrpRequestsAwaitingPayment(): Promise<PendingSrpRequestRow[]> {
  return query<PendingSrpRequestRow>(
    `SELECT id, character_id, final_payout_amount, killmail_id
     FROM bb.srp_requests
     WHERE status = 'approved' AND payment_journal_id IS NULL`
  );
}

export async function markSrpRequestPaidViaReconciliation(
  srpId: number,
  paymentJournalId: bigint,
  paymentAmount: bigint,
  paidAt: Date
): Promise<void> {
  await queryRaw(
    `UPDATE bb.srp_requests
     SET status = 'paid',
         payment_journal_id = $1,
         payment_amount = $2,
         paid_at = $3,
         updated_at = NOW()
     WHERE id = $4`,
    [paymentJournalId, paymentAmount, paidAt, srpId]
  );
}

export async function findSrpRequestByKillmailIdForDupe(
  killmailId: bigint
): Promise<{
  id: number;
  status: string;
  paid_at: Date | null;
  final_payout_amount: bigint;
} | null> {
  return queryOne<{
    id: number;
    status: string;
    paid_at: Date | null;
    final_payout_amount: bigint;
  }>(
    `SELECT id, status, paid_at, final_payout_amount
     FROM bb.srp_requests
     WHERE killmail_id = $1`,
    [killmailId]
  );
}

export interface CreateAutoRejectedSrpRequestData {
  character_id: bigint;
  character_name: string;
  corporation_id?: bigint | null;
  corporation_name?: string | null;
  alliance_id?: bigint | null;
  alliance_name?: string | null;
  killmail_id?: bigint | null;
  killmail_hash: string;
  killmail_time: Date;
  ship_type_id?: number | null;
  ship_name: string;
  solar_system_id?: number | null;
  solar_system_name?: string | null;
  denial_reason: string;
  mail_id: bigint;
  mail_subject: string;
  mail_body: string;
  proximity_data?: unknown | null;
  submitted_at: Date;
}

export async function createAutoRejectedSrpRequest(
  data: CreateAutoRejectedSrpRequestData
): Promise<SrpRequestRow> {
  const result = await queryOne<SrpRequestRow>(
    `INSERT INTO bb.srp_requests (
      character_id, character_name, corporation_id, corporation_name,
      alliance_id, alliance_name, killmail_id, killmail_hash, killmail_time,
      ship_type_id, ship_name, is_polarized, solar_system_id, solar_system_name,
      hunter_donations, base_payout_amount, final_payout_amount, payout_adjusted,
      status, denial_reason, requires_fc_approval, mail_id, mail_subject,
      mail_body, admin_notes, proximity_data, submitted_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, false, $12, $13,
      0, 0, 0, false, 'denied', $14, false, $15, $16, $17, '[AUTO-REJECTION]',
      $18, $19
    )
    RETURNING ${SRP_REQUEST_COLUMNS}`,
    [
      data.character_id,
      data.character_name,
      data.corporation_id ?? null,
      data.corporation_name ?? null,
      data.alliance_id ?? null,
      data.alliance_name ?? null,
      data.killmail_id ?? null,
      data.killmail_hash,
      data.killmail_time,
      data.ship_type_id ?? null,
      data.ship_name,
      data.solar_system_id ?? null,
      data.solar_system_name ?? null,
      data.denial_reason,
      data.mail_id,
      data.mail_subject,
      data.mail_body,
      data.proximity_data ? JSON.stringify(data.proximity_data) : null,
      data.submitted_at,
    ]
  );

  if (!result) {
    throw new Error('Failed to create auto-rejected SRP request');
  }

  return result;
}

export interface CreatePendingSrpRequestData {
  character_id: bigint;
  character_name: string;
  corporation_id?: bigint | null;
  corporation_name?: string | null;
  alliance_id?: bigint | null;
  alliance_name?: string | null;
  killmail_id: bigint;
  killmail_hash: string;
  killmail_time: Date;
  ship_type_id?: number | null;
  ship_name: string;
  is_polarized?: boolean;
  solar_system_id?: number | null;
  solar_system_name?: string | null;
  base_payout_amount: bigint;
  final_payout_amount: bigint;
  requires_fc_approval?: boolean;
  mail_id: bigint;
  mail_subject: string;
  mail_body: string;
  validation_warnings?: string[];
  proximity_data?: unknown | null;
}

export async function createPendingSrpRequest(
  data: CreatePendingSrpRequestData
): Promise<SrpRequestRow> {
  const result = await queryOne<SrpRequestRow>(
    `INSERT INTO bb.srp_requests (
      character_id, character_name, corporation_id, corporation_name,
      alliance_id, alliance_name, killmail_id, killmail_hash, killmail_time,
      ship_type_id, ship_name, is_polarized, solar_system_id, solar_system_name,
      base_payout_amount, final_payout_amount, status, requires_fc_approval,
      mail_id, mail_subject, mail_body, validation_warnings, proximity_data
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14,
      $15, $16, 'pending', $17, $18, $19, $20, $21, $22
    )
    RETURNING ${SRP_REQUEST_COLUMNS}`,
    [
      data.character_id,
      data.character_name,
      data.corporation_id ?? null,
      data.corporation_name ?? null,
      data.alliance_id ?? null,
      data.alliance_name ?? null,
      data.killmail_id,
      data.killmail_hash,
      data.killmail_time,
      data.ship_type_id ?? null,
      data.ship_name,
      data.is_polarized ?? false,
      data.solar_system_id ?? null,
      data.solar_system_name ?? null,
      data.base_payout_amount,
      data.final_payout_amount,
      data.requires_fc_approval ?? false,
      data.mail_id,
      data.mail_subject,
      data.mail_body,
      data.validation_warnings ?? [],
      data.proximity_data ? JSON.stringify(data.proximity_data) : null,
    ]
  );

  if (!result) {
    throw new Error('Failed to create SRP request');
  }

  return result;
}
