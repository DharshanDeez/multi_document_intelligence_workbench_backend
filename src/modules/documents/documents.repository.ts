import type { DatabaseSync } from 'node:sqlite'
import { db } from '../../infrastructure/db/client.js'

export type ProcessingEvent = {
  step: string
  status: string
  message: string
  createdAt: string
}

export type DocumentRecord = {
  id: string
  originalName: string
  storedName: string
  storedPath: string
  mimeType: string
  sizeBytes: number
  status: string
  errorMessage: string | null
  pageCount: number | null
  charCount: number | null
  chunkCount: number | null
  textExcerpt: string | null
  processingSteps: ProcessingEvent[]
  createdAt: string
}

type DocumentRow = {
  id: string
  original_name: string
  stored_name: string
  stored_path: string
  mime_type: string
  size_bytes: number
  status: string
  error_message: string | null
  page_count: number | null
  char_count: number | null
  chunk_count: number | null
  text_content: string | null
  created_at: string
}

const listQuery = `
  SELECT
    d.id,
    d.original_name,
    d.stored_name,
    d.stored_path,
    d.mime_type,
    d.size_bytes,
    d.status,
    d.error_message,
    e.page_count,
    e.char_count,
    e.chunk_count,
    e.text_content,
    d.created_at
  FROM documents d
  LEFT JOIN document_extractions e ON e.document_id = d.id
`

function toRecord(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    originalName: row.original_name,
    storedName: row.stored_name,
    storedPath: row.stored_path,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    status: row.status,
    errorMessage: row.error_message,
    pageCount: row.page_count,
    charCount: row.char_count,
    chunkCount: row.chunk_count,
    textExcerpt: row.text_content ? row.text_content.slice(0, 240) : null,
    processingSteps: [],
    createdAt: row.created_at,
  }
}

/** SQLite persistence for documents, extracts, chunks, and processing events. */
export class DocumentRepository {
  constructor(private readonly database: DatabaseSync = db) {}

  insert(input: {
    id: string
    originalName: string
    storedName: string
    storedPath: string
    mimeType: string
    sizeBytes: number
    status: string
  }): void {
    this.database
      .prepare(
        `INSERT INTO documents (
          id, original_name, stored_name, stored_path, mime_type, size_bytes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.id,
        input.originalName,
        input.storedName,
        input.storedPath,
        input.mimeType,
        input.sizeBytes,
        input.status,
      )
  }

  saveExtraction(
    documentId: string,
    text: string,
    pageCount: number | null,
    chunkCount: number,
  ): void {
    this.database
      .prepare(
        `INSERT INTO document_extractions (document_id, text_content, page_count, char_count, chunk_count)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(document_id) DO UPDATE SET
           text_content = excluded.text_content,
           page_count = excluded.page_count,
           char_count = excluded.char_count,
           chunk_count = excluded.chunk_count`,
      )
      .run(documentId, text, pageCount, text.length, chunkCount)
  }

  saveChunks(
    documentId: string,
    chunks: Array<{
      id: string
      chunkIndex: number
      pageStart: number | null
      pageEnd: number | null
      text: string
    }>,
  ): void {
    const insert = this.database.prepare(
      `INSERT INTO document_chunks (id, document_id, chunk_index, page_start, page_end, text_content)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )

    for (const chunk of chunks) {
      insert.run(
        chunk.id,
        documentId,
        chunk.chunkIndex,
        chunk.pageStart,
        chunk.pageEnd,
        chunk.text,
      )
    }
  }

  insertProcessingEvent(input: {
    id: string
    documentId: string
    step: string
    status: string
    message: string
  }): void {
    this.database
      .prepare(
        `INSERT INTO processing_events (id, document_id, step, status, message)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(input.id, input.documentId, input.step, input.status, input.message)
  }

  listProcessingEvents(documentId: string): ProcessingEvent[] {
    return (
      this.database
        .prepare(
          `SELECT step, status, message, created_at
           FROM processing_events
           WHERE document_id = ?
           ORDER BY created_at ASC, rowid ASC`,
        )
        .all(documentId) as Array<{
        step: string
        status: string
        message: string
        created_at: string
      }>
    ).map((row) => ({
      step: row.step,
      status: row.status,
      message: row.message,
      createdAt: row.created_at,
    }))
  }

  updateStatus(documentId: string, status: string, errorMessage: string | null): void {
    this.database
      .prepare(`UPDATE documents SET status = ?, error_message = ? WHERE id = ?`)
      .run(status, errorMessage, documentId)
  }

  list(): DocumentRecord[] {
    return (this.database.prepare(`${listQuery} ORDER BY d.created_at DESC`).all() as DocumentRow[]).map(
      (row) => this.withEvents(toRecord(row)),
    )
  }

  getById(id: string): DocumentRecord | null {
    const row = this.database.prepare(`${listQuery} WHERE d.id = ?`).get(id) as
      | DocumentRow
      | undefined
    return row ? this.withEvents(toRecord(row)) : null
  }

  deleteById(id: string): void {
    this.database.prepare('DELETE FROM documents WHERE id = ?').run(id)
  }

  clearAll(): void {
    this.database.exec(`
      DELETE FROM findings;
      DELETE FROM analysis_documents;
      DELETE FROM analysis_runs;
      DELETE FROM chunk_vectors;
      DELETE FROM processing_events;
      DELETE FROM document_chunks;
      DELETE FROM document_extractions;
      DELETE FROM documents;
    `)
  }

  private withEvents(record: DocumentRecord): DocumentRecord {
    return {
      ...record,
      processingSteps: this.listProcessingEvents(record.id),
    }
  }
}

export const documentRepository = new DocumentRepository()

export function insertDocument(input: {
  id: string
  originalName: string
  storedName: string
  storedPath: string
  mimeType: string
  sizeBytes: number
  status: string
}): void {
  documentRepository.insert(input)
}

export function saveExtraction(
  documentId: string,
  text: string,
  pageCount: number | null,
  chunkCount: number,
): void {
  documentRepository.saveExtraction(documentId, text, pageCount, chunkCount)
}

export function saveChunks(
  documentId: string,
  chunks: Array<{
    id: string
    chunkIndex: number
    pageStart: number | null
    pageEnd: number | null
    text: string
  }>,
): void {
  documentRepository.saveChunks(documentId, chunks)
}

export function insertProcessingEvent(input: {
  id: string
  documentId: string
  step: string
  status: string
  message: string
}): void {
  documentRepository.insertProcessingEvent(input)
}

export function listProcessingEvents(documentId: string): ProcessingEvent[] {
  return documentRepository.listProcessingEvents(documentId)
}

export function updateDocumentStatus(
  documentId: string,
  status: string,
  errorMessage: string | null,
): void {
  documentRepository.updateStatus(documentId, status, errorMessage)
}

export function listDocuments(): DocumentRecord[] {
  return documentRepository.list()
}

export function getDocument(id: string): DocumentRecord | null {
  return documentRepository.getById(id)
}

export function deleteDocumentRow(id: string): void {
  documentRepository.deleteById(id)
}

export function clearAllRows(): void {
  documentRepository.clearAll()
}
