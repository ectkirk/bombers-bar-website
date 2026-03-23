import { query, queryOne, queryRaw } from '../../db';

export interface ProcessedMailRow {
  mail_id: bigint;
  processed_at: Date | null;
  srp_request_id: number | null;
  error_message: string | null;
  from_character_id: bigint | null;
  subject: string | null;
  mail_timestamp: Date | null;
  mail_header: unknown | null;
  mail_body: string | null;
  status: string | null;
  sender_name: string | null;
}

const PROCESSED_MAIL_COLUMNS = `
  mail_id, processed_at, srp_request_id, error_message, from_character_id,
  subject, mail_timestamp, mail_header, mail_body, status, sender_name
`;

const PROCESSED_MAIL_LIST_COLUMNS = `
  mail_id, from_character_id, sender_name, subject, mail_timestamp,
  processed_at, status, srp_request_id, error_message
`;

export async function getAllProcessedMailIds(): Promise<bigint[]> {
  const rows = await query<{ mail_id: bigint }>(`SELECT mail_id FROM bb.processed_mails`);
  return rows.map((r) => r.mail_id);
}

export async function findProcessedMails(
  status: string | null,
  limit: number = 100,
  offset: number = 0
): Promise<{ rows: Omit<ProcessedMailRow, 'mail_header' | 'mail_body'>[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (status) {
    conditions.push(`status = $${paramIndex++}`);
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [rows, countResult] = await Promise.all([
    query<Omit<ProcessedMailRow, 'mail_header' | 'mail_body'>>(
      `SELECT ${PROCESSED_MAIL_LIST_COLUMNS}
       FROM bb.processed_mails
       ${whereClause}
       ORDER BY processed_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, limit, offset]
    ),
    query<{ count: string }>(
      `SELECT COUNT(*)::text as count FROM bb.processed_mails ${whereClause}`,
      params
    ),
  ]);

  return {
    rows,
    total: parseInt(countResult[0]?.count || '0', 10),
  };
}

export async function findProcessedMailById(mailId: bigint): Promise<ProcessedMailRow | null> {
  return queryOne<ProcessedMailRow>(
    `SELECT ${PROCESSED_MAIL_COLUMNS} FROM bb.processed_mails WHERE mail_id = $1`,
    [mailId]
  );
}

export interface UpsertProcessedMailData {
  mail_id: bigint;
  from_character_id: bigint;
  sender_name: string;
  subject: string;
  mail_timestamp: Date;
  mail_body?: string;
  status: string;
  error_message?: string | null;
  srp_request_id?: number | null;
}

export async function upsertProcessedMail(data: UpsertProcessedMailData): Promise<void> {
  await queryRaw(
    `INSERT INTO bb.processed_mails (
      mail_id, from_character_id, sender_name, subject, mail_timestamp,
      mail_body, status, error_message, srp_request_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    ON CONFLICT (mail_id) DO UPDATE SET
      srp_request_id = COALESCE(EXCLUDED.srp_request_id, bb.processed_mails.srp_request_id),
      status = COALESCE(EXCLUDED.status, bb.processed_mails.status)`,
    [
      data.mail_id,
      data.from_character_id,
      data.sender_name,
      data.subject,
      data.mail_timestamp,
      data.mail_body ?? null,
      data.status,
      data.error_message ?? null,
      data.srp_request_id ?? null,
    ]
  );
}

export async function updateProcessedMailSrpRequest(
  mailId: bigint,
  srpRequestId: number,
  status: string
): Promise<void> {
  await queryRaw(
    `UPDATE bb.processed_mails
     SET srp_request_id = $1, status = $2
     WHERE mail_id = $3`,
    [srpRequestId, status, mailId]
  );
}
