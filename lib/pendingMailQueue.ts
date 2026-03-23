import {
  createPendingMailSend,
  getPendingMailsReadyToSend as getPendingMailsReady,
  deletePendingMailSend,
  updatePendingMailRetry,
  getPendingMailStats,
  PendingMailSendRow,
} from '@/lib/queries/srp';
import type { QueueMailParams, PendingMail, QueueStats } from '@/types/srp';
import { logger } from './utils/logger';

export async function queueMailSend({
  mailType,
  recipientCharacterId,
  payload,
  retryAfter,
}: QueueMailParams): Promise<number> {
  const id = await createPendingMailSend(
    mailType,
    BigInt(recipientCharacterId),
    payload,
    retryAfter
  );

  logger.info(
    `Queued ${mailType} mail to ${recipientCharacterId} (ID: ${id}) - retry after ${retryAfter.toISOString()}`,
    { module: 'MAIL_QUEUE' }
  );

  return id;
}

function toPendingMail(row: PendingMailSendRow): PendingMail {
  return {
    id: row.id,
    mail_type: row.mail_type,
    recipient_character_id: Number(row.recipient_character_id),
    payload: row.payload as Record<string, unknown>,
    retry_after: row.retry_after,
    attempts: row.attempts ?? 0,
    last_error: row.last_error,
  };
}

export async function getPendingMailsReadyToSend(): Promise<PendingMail[]> {
  const mails = await getPendingMailsReady(15);
  return mails.map(toPendingMail);
}

export async function markMailSent(queueId: number): Promise<void> {
  await deletePendingMailSend(queueId);
  logger.info(`Mail ${queueId} sent successfully - removed from queue`, { module: 'MAIL_QUEUE' });
}

export async function updateMailRetry(
  queueId: number,
  newRetryAfter: Date,
  error: string
): Promise<void> {
  await updatePendingMailRetry(queueId, newRetryAfter, error);

  logger.info(`Mail ${queueId} still rate limited - retry after ${newRetryAfter.toISOString()}`, {
    module: 'MAIL_QUEUE',
  });
}

export async function removeMailFromQueue(queueId: number, reason: string): Promise<void> {
  await deletePendingMailSend(queueId);
  logger.info(`Mail ${queueId} removed from queue - ${reason}`, { module: 'MAIL_QUEUE' });
}

export async function getQueueStats(): Promise<QueueStats> {
  const stats = await getPendingMailStats();
  return {
    total_queued: stats.total_queued,
    ready_to_send: stats.ready_to_send,
    waiting: stats.total_queued - stats.ready_to_send,
  };
}
