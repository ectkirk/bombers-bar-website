import { describe, it, expect, afterEach } from 'vitest';
import { deleteTestPendingMails, findPendingMailById } from '@/__tests__/setup/db';
import {
  queueMailSend,
  getPendingMailsReadyToSend,
  markMailSent,
  updateMailRetry,
  removeMailFromQueue,
  getQueueStats,
} from '@/lib/pendingMailQueue';

describe('Pending Mail Queue', () => {
  const testRecipientId = 888888888;

  afterEach(async () => {
    await deleteTestPendingMails(testRecipientId);
  });

  describe('queueMailSend', () => {
    it('should queue a mail and return the ID', async () => {
      const retryAfter = new Date(Date.now() + 60000);
      const id = await queueMailSend({
        mailType: 'srp_approved',
        recipientCharacterId: testRecipientId,
        payload: { amount: 1000000 },
        retryAfter,
      });

      expect(id).toBeGreaterThan(0);

      const mail = await findPendingMailById(id);
      expect(mail).not.toBeNull();
      expect(mail?.mail_type).toBe('srp_approved');
    });
  });

  describe('getPendingMailsReadyToSend', () => {
    it('should return mails with retry_after in the past', async () => {
      const pastDate = new Date(Date.now() - 60000);
      await queueMailSend({
        mailType: 'test_mail',
        recipientCharacterId: testRecipientId,
        payload: { test: true },
        retryAfter: pastDate,
      });

      const mails = await getPendingMailsReadyToSend();
      const testMail = mails.find((m) => m.recipient_character_id === testRecipientId);

      expect(testMail).toBeDefined();
      expect(testMail?.mail_type).toBe('test_mail');
    });

    it('should not return mails with retry_after in the future', async () => {
      const futureDate = new Date(Date.now() + 3600000);
      await queueMailSend({
        mailType: 'future_mail',
        recipientCharacterId: testRecipientId,
        payload: { test: true },
        retryAfter: futureDate,
      });

      const mails = await getPendingMailsReadyToSend();
      const testMail = mails.find((m) => m.mail_type === 'future_mail');

      expect(testMail).toBeUndefined();
    });
  });

  describe('markMailSent', () => {
    it('should delete the mail from queue', async () => {
      const id = await queueMailSend({
        mailType: 'to_delete',
        recipientCharacterId: testRecipientId,
        payload: {},
        retryAfter: new Date(),
      });

      await markMailSent(id);

      const mail = await findPendingMailById(id);
      expect(mail).toBeNull();
    });
  });

  describe('updateMailRetry', () => {
    it('should increment attempts and update retry_after', async () => {
      const id = await queueMailSend({
        mailType: 'retry_test',
        recipientCharacterId: testRecipientId,
        payload: {},
        retryAfter: new Date(),
      });

      const newRetryAfter = new Date(Date.now() + 120000);
      await updateMailRetry(id, newRetryAfter, 'Rate limited');

      const mail = await findPendingMailById(id);
      expect(mail?.attempts).toBe(1);
      expect(mail?.last_error).toBe('Rate limited');
    });
  });

  describe('removeMailFromQueue', () => {
    it('should delete the mail from queue', async () => {
      const id = await queueMailSend({
        mailType: 'to_remove',
        recipientCharacterId: testRecipientId,
        payload: {},
        retryAfter: new Date(),
      });

      await removeMailFromQueue(id, 'Max attempts reached');

      const mail = await findPendingMailById(id);
      expect(mail).toBeNull();
    });
  });

  describe('getQueueStats', () => {
    it('should return correct queue statistics', async () => {
      const pastDate = new Date(Date.now() - 60000);
      const futureDate = new Date(Date.now() + 3600000);

      await queueMailSend({
        mailType: 'ready_mail',
        recipientCharacterId: testRecipientId,
        payload: {},
        retryAfter: pastDate,
      });

      await queueMailSend({
        mailType: 'waiting_mail',
        recipientCharacterId: testRecipientId,
        payload: {},
        retryAfter: futureDate,
      });

      const stats = await getQueueStats();

      expect(stats.total_queued).toBeGreaterThanOrEqual(2);
      expect(stats.ready_to_send).toBeGreaterThanOrEqual(1);
    });
  });
});
