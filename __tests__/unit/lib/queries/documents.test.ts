import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { queryRaw, query } from '@/lib/db';
import {
  findDocumentByFilename,
  findDocumentContentByFilename,
  listDocuments,
  documentExists,
  createDocument,
  updateDocumentContent,
  softDeleteDocument,
  DocumentRow,
} from '@/lib/queries/documents';

const TEST_PREFIX = 'test_doc_' + Date.now();
const TEST_USER_ID = BigInt(1234567890);

async function createTestUser(characterId: bigint, name: string): Promise<void> {
  await queryRaw(
    `INSERT INTO bb.users (character_id, character_name)
     VALUES ($1, $2)
     ON CONFLICT (character_id) DO NOTHING`,
    [characterId.toString(), name]
  );
}

async function deleteTestUser(characterId: bigint): Promise<void> {
  await queryRaw(`DELETE FROM bb.users WHERE character_id = $1`, [characterId.toString()]);
}

async function createTestDocument(
  filename: string,
  options: {
    title?: string;
    content?: string;
    isPrivate?: boolean;
    deletedAt?: Date | null;
  } = {}
): Promise<void> {
  const {
    title = `Test Document ${filename}`,
    content = 'Test content',
    isPrivate = false,
    deletedAt = null,
  } = options;

  await queryRaw(
    `INSERT INTO bb.documents (title, filename, content, is_private, updated_by, deleted_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [title, filename, content, isPrivate, TEST_USER_ID.toString(), deletedAt]
  );
}

async function deleteTestDocuments(): Promise<void> {
  await queryRaw(`DELETE FROM bb.documents WHERE filename LIKE $1`, [`${TEST_PREFIX}%`]);
}

async function findDocumentDirectly(
  filename: string
): Promise<(DocumentRow & { deleted_at: Date | null }) | null> {
  const rows = await query<DocumentRow & { deleted_at: Date | null }>(
    `SELECT id, title, filename, content, is_private, created_at, updated_at, updated_by, deleted_at
     FROM bb.documents WHERE filename = $1`,
    [filename]
  );
  return rows[0] ?? null;
}

describe('Documents Query Functions', () => {
  beforeAll(async () => {
    await deleteTestDocuments();
    await createTestUser(TEST_USER_ID, 'Test User');
  });

  afterAll(async () => {
    await deleteTestDocuments();
    await deleteTestUser(TEST_USER_ID);
  });

  afterEach(async () => {
    await deleteTestDocuments();
  });

  describe('findDocumentByFilename', () => {
    it('should return document when found by filename', async () => {
      const filename = `${TEST_PREFIX}_find_by_filename`;
      await createTestDocument(filename, {
        title: 'Find Me',
        content: 'Document content here',
        isPrivate: true,
      });

      const result = await findDocumentByFilename(filename);

      expect(result).not.toBeNull();
      expect(result?.filename).toBe(filename);
      expect(result?.title).toBe('Find Me');
      expect(result?.content).toBe('Document content here');
      expect(result?.is_private).toBe(true);
      expect(result?.deleted_at).toBeNull();
    });

    it('should return null when document does not exist', async () => {
      const result = await findDocumentByFilename('nonexistent_document_xyz');

      expect(result).toBeNull();
    });

    it('should not return soft-deleted documents', async () => {
      const filename = `${TEST_PREFIX}_soft_deleted`;
      await createTestDocument(filename, { deletedAt: new Date() });

      const result = await findDocumentByFilename(filename);

      expect(result).toBeNull();
    });
  });

  describe('findDocumentContentByFilename', () => {
    it('should return content and is_private for existing document', async () => {
      const filename = `${TEST_PREFIX}_find_content`;
      await createTestDocument(filename, {
        content: 'Specific content here',
        isPrivate: true,
      });

      const result = await findDocumentContentByFilename(filename);

      expect(result).not.toBeNull();
      expect(result?.content).toBe('Specific content here');
      expect(result?.is_private).toBe(true);
    });

    it('should return null when document does not exist', async () => {
      const result = await findDocumentContentByFilename('nonexistent_doc');

      expect(result).toBeNull();
    });

    it('should not return content for soft-deleted documents', async () => {
      const filename = `${TEST_PREFIX}_content_deleted`;
      await createTestDocument(filename, { deletedAt: new Date() });

      const result = await findDocumentContentByFilename(filename);

      expect(result).toBeNull();
    });
  });

  describe('listDocuments', () => {
    it('should return all non-deleted documents', async () => {
      const filename1 = `${TEST_PREFIX}_list_1`;
      const filename2 = `${TEST_PREFIX}_list_2`;
      await createTestDocument(filename1, { title: 'Doc 1', isPrivate: false });
      await createTestDocument(filename2, { title: 'Doc 2', isPrivate: true });

      const result = await listDocuments();

      const testDocs = result.filter((d) => d.filename.startsWith(TEST_PREFIX));
      expect(testDocs.length).toBe(2);

      const doc1 = testDocs.find((d) => d.filename === filename1);
      const doc2 = testDocs.find((d) => d.filename === filename2);

      expect(doc1).toBeDefined();
      expect(doc1?.title).toBe('Doc 1');
      expect(doc1?.is_private).toBe(false);

      expect(doc2).toBeDefined();
      expect(doc2?.title).toBe('Doc 2');
      expect(doc2?.is_private).toBe(true);
    });

    it('should not include soft-deleted documents in list', async () => {
      const activeFilename = `${TEST_PREFIX}_list_active`;
      const deletedFilename = `${TEST_PREFIX}_list_deleted`;
      await createTestDocument(activeFilename);
      await createTestDocument(deletedFilename, { deletedAt: new Date() });

      const result = await listDocuments();

      const testDocs = result.filter((d) => d.filename.startsWith(TEST_PREFIX));
      expect(testDocs.length).toBe(1);
      expect(testDocs[0].filename).toBe(activeFilename);
    });

    it('should return empty array when no documents exist', async () => {
      const result = await listDocuments();

      const testDocs = result.filter((d) => d.filename.startsWith(TEST_PREFIX));
      expect(testDocs.length).toBe(0);
    });
  });

  describe('documentExists', () => {
    it('should return true when document exists', async () => {
      const filename = `${TEST_PREFIX}_exists`;
      await createTestDocument(filename);

      const result = await documentExists(filename);

      expect(result).toBe(true);
    });

    it('should return false when document does not exist', async () => {
      const result = await documentExists('nonexistent_document_abc');

      expect(result).toBe(false);
    });

    it('should return true even for soft-deleted documents', async () => {
      const filename = `${TEST_PREFIX}_exists_deleted`;
      await createTestDocument(filename, { deletedAt: new Date() });

      const result = await documentExists(filename);

      expect(result).toBe(true);
    });
  });

  describe('createDocument', () => {
    it('should create a new document', async () => {
      const filename = `${TEST_PREFIX}_create`;

      await createDocument('New Document', filename, 'New content', false, TEST_USER_ID);

      const doc = await findDocumentDirectly(filename);
      expect(doc).not.toBeNull();
      expect(doc?.title).toBe('New Document');
      expect(doc?.filename).toBe(filename);
      expect(doc?.content).toBe('New content');
      expect(doc?.is_private).toBe(false);
      expect(doc?.updated_by).toBe(TEST_USER_ID.toString());
      expect(doc?.deleted_at).toBeNull();
    });

    it('should create a private document', async () => {
      const filename = `${TEST_PREFIX}_create_private`;

      await createDocument('Private Doc', filename, 'Secret content', true, TEST_USER_ID);

      const doc = await findDocumentDirectly(filename);
      expect(doc).not.toBeNull();
      expect(doc?.is_private).toBe(true);
    });

    it('should handle large content', async () => {
      const filename = `${TEST_PREFIX}_large_content`;
      const largeContent = 'x'.repeat(10000);

      await createDocument('Large Doc', filename, largeContent, false, TEST_USER_ID);

      const doc = await findDocumentDirectly(filename);
      expect(doc?.content).toBe(largeContent);
      expect(doc?.content?.length).toBe(10000);
    });
  });

  describe('updateDocumentContent', () => {
    it('should update document content', async () => {
      const filename = `${TEST_PREFIX}_update`;
      await createTestDocument(filename, { content: 'Original content' });

      const rowCount = await updateDocumentContent(filename, 'Updated content', TEST_USER_ID);

      expect(rowCount).toBe(1);
      const doc = await findDocumentDirectly(filename);
      expect(doc?.content).toBe('Updated content');
      expect(doc?.updated_by).toBe(TEST_USER_ID.toString());
    });

    it('should return 0 when document does not exist', async () => {
      const rowCount = await updateDocumentContent(
        'nonexistent_document',
        'New content',
        TEST_USER_ID
      );

      expect(rowCount).toBe(0);
    });

    it('should not update soft-deleted documents', async () => {
      const filename = `${TEST_PREFIX}_update_deleted`;
      await createTestDocument(filename, {
        content: 'Original content',
        deletedAt: new Date(),
      });

      const rowCount = await updateDocumentContent(filename, 'New content', TEST_USER_ID);

      expect(rowCount).toBe(0);
      const doc = await findDocumentDirectly(filename);
      expect(doc?.content).toBe('Original content');
    });

    it('should update updated_at timestamp', async () => {
      const filename = `${TEST_PREFIX}_update_timestamp`;
      await createTestDocument(filename);

      const beforeUpdate = await findDocumentDirectly(filename);
      const originalUpdatedAt = beforeUpdate?.updated_at;

      await new Promise((resolve) => setTimeout(resolve, 10));

      await updateDocumentContent(filename, 'New content', TEST_USER_ID);

      const afterUpdate = await findDocumentDirectly(filename);

      if (originalUpdatedAt && afterUpdate?.updated_at) {
        expect(afterUpdate.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
      } else {
        expect(afterUpdate?.updated_at).not.toBeNull();
      }
    });
  });

  describe('softDeleteDocument', () => {
    it('should soft delete an existing document', async () => {
      const filename = `${TEST_PREFIX}_soft_delete`;
      await createTestDocument(filename);

      const rowCount = await softDeleteDocument(filename, TEST_USER_ID);

      expect(rowCount).toBe(1);
      const doc = await findDocumentDirectly(filename);
      expect(doc).not.toBeNull();
      expect(doc?.deleted_at).not.toBeNull();
      expect(doc?.updated_by).toBe(TEST_USER_ID.toString());
    });

    it('should return 0 when document does not exist', async () => {
      const rowCount = await softDeleteDocument('nonexistent_doc', TEST_USER_ID);

      expect(rowCount).toBe(0);
    });

    it('should return 0 when document is already soft-deleted', async () => {
      const filename = `${TEST_PREFIX}_already_deleted`;
      await createTestDocument(filename, { deletedAt: new Date() });

      const rowCount = await softDeleteDocument(filename, TEST_USER_ID);

      expect(rowCount).toBe(0);
    });

    it('should not be returned by findDocumentByFilename after soft delete', async () => {
      const filename = `${TEST_PREFIX}_find_after_delete`;
      await createTestDocument(filename);

      const beforeDelete = await findDocumentByFilename(filename);
      expect(beforeDelete).not.toBeNull();

      await softDeleteDocument(filename, TEST_USER_ID);

      const afterDelete = await findDocumentByFilename(filename);
      expect(afterDelete).toBeNull();
    });

    it('should not appear in listDocuments after soft delete', async () => {
      const filename = `${TEST_PREFIX}_list_after_delete`;
      await createTestDocument(filename);

      const beforeDelete = await listDocuments();
      const testDocsBeforeDelete = beforeDelete.filter((d) => d.filename === filename);
      expect(testDocsBeforeDelete.length).toBe(1);

      await softDeleteDocument(filename, TEST_USER_ID);

      const afterDelete = await listDocuments();
      const testDocsAfterDelete = afterDelete.filter((d) => d.filename === filename);
      expect(testDocsAfterDelete.length).toBe(0);
    });
  });
});
