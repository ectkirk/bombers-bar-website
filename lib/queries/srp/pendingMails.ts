import { query, queryOne, queryRaw } from '../../db';

export interface PendingMailSendRow {
  id: number;
  mail_type: string;
  recipient_character_id: bigint;
  payload: unknown;
  retry_after: Date;
  attempts: number | null;
  last_error: string | null;
  created_at: Date | null;
  updated_at: Date | null;
}

const PENDING_MAIL_SEND_COLUMNS = `
  id, mail_type, recipient_character_id, payload, retry_after,
  attempts, last_error, created_at, updated_at
`;

export async function createPendingMailSend(
  mailType: string,
  recipientCharacterId: bigint,
  payload: unknown,
  retryAfter: Date
): Promise<number> {
  const result = await queryOne<{ id: number }>(
    `INSERT INTO bb.pending_mail_sends (
      mail_type, recipient_character_id, payload, retry_after
    ) VALUES ($1, $2, $3, $4)
    RETURNING id`,
    [mailType, recipientCharacterId, JSON.stringify(payload), retryAfter]
  );

  if (!result) {
    throw new Error('Failed to create pending mail send');
  }

  return result.id;
}

export async function getPendingMailsReadyToSend(
  limit: number = 15
): Promise<PendingMailSendRow[]> {
  return query<PendingMailSendRow>(
    `SELECT ${PENDING_MAIL_SEND_COLUMNS}
     FROM bb.pending_mail_sends
     WHERE retry_after <= NOW()
     ORDER BY retry_after ASC
     LIMIT $1`,
    [limit]
  );
}

export async function deletePendingMailSend(id: number): Promise<void> {
  await queryRaw(`DELETE FROM bb.pending_mail_sends WHERE id = $1`, [id]);
}

export async function updatePendingMailRetry(
  id: number,
  newRetryAfter: Date,
  error: string
): Promise<void> {
  await queryRaw(
    `UPDATE bb.pending_mail_sends
     SET attempts = COALESCE(attempts, 0) + 1, retry_after = $1, last_error = $2, updated_at = NOW()
     WHERE id = $3`,
    [newRetryAfter, error, id]
  );
}

export async function getPendingMailStats(): Promise<{
  total_queued: number;
  ready_to_send: number;
}> {
  const result = await queryOne<{ total_queued: string; ready_to_send: string }>(
    `SELECT
      COUNT(*)::text as total_queued,
      COUNT(*) FILTER (WHERE retry_after <= NOW())::text as ready_to_send
     FROM bb.pending_mail_sends`
  );

  return {
    total_queued: parseInt(result?.total_queued || '0', 10),
    ready_to_send: parseInt(result?.ready_to_send || '0', 10),
  };
}
