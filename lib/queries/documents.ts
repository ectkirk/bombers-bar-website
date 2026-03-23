import { query, queryOne, queryRaw } from '../db';

export interface DocumentRow {
  id: number;
  title: string;
  filename: string;
  content: string;
  is_private: boolean;
  created_at: Date | null;
  updated_at: Date | null;
  updated_by: string | null;
  deleted_at: Date | null;
}

export interface DocumentListRow {
  title: string;
  filename: string;
  is_private: boolean;
}

export interface DocumentContentRow {
  content: string;
  is_private: boolean;
}

export async function findDocumentByFilename(filename: string): Promise<DocumentRow | null> {
  return queryOne<DocumentRow>(
    `SELECT id, title, filename, content, is_private, created_at, updated_at, updated_by, deleted_at
     FROM bb.documents
     WHERE filename = $1 AND deleted_at IS NULL`,
    [filename]
  );
}

export async function findDocumentContentByFilename(
  filename: string
): Promise<DocumentContentRow | null> {
  return queryOne<DocumentContentRow>(
    `SELECT content, is_private
     FROM bb.documents
     WHERE filename = $1 AND deleted_at IS NULL`,
    [filename]
  );
}

export async function listDocuments(): Promise<DocumentListRow[]> {
  return query<DocumentListRow>(
    `SELECT title, filename, is_private
     FROM bb.documents
     WHERE deleted_at IS NULL
     ORDER BY created_at ASC`
  );
}

export async function documentExists(filename: string): Promise<boolean> {
  const result = await queryOne<{ exists: boolean }>(
    `SELECT EXISTS(SELECT 1 FROM bb.documents WHERE filename = $1) as exists`,
    [filename]
  );
  return result?.exists ?? false;
}

export async function createDocument(
  title: string,
  filename: string,
  content: string,
  isPrivate: boolean,
  updatedBy: bigint
): Promise<void> {
  await query(
    `INSERT INTO bb.documents (title, filename, content, is_private, updated_by)
     VALUES ($1, $2, $3, $4, $5)`,
    [title, filename, content, isPrivate, updatedBy.toString()]
  );
}

export async function updateDocumentContent(
  filename: string,
  content: string,
  updatedBy: bigint
): Promise<number> {
  const result = await queryRaw(
    `UPDATE bb.documents
     SET content = $1, updated_by = $2, updated_at = NOW()
     WHERE filename = $3 AND deleted_at IS NULL`,
    [content, updatedBy.toString(), filename]
  );
  return result.rowCount ?? 0;
}

export async function softDeleteDocument(filename: string, updatedBy: bigint): Promise<number> {
  const result = await queryRaw(
    `UPDATE bb.documents
     SET deleted_at = NOW(), updated_by = $1
     WHERE filename = $2 AND deleted_at IS NULL`,
    [updatedBy.toString(), filename]
  );
  return result.rowCount ?? 0;
}
