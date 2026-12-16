import type { DatabaseSync } from 'node:sqlite'
import { db } from '../../infrastructure/db/client.js'
import { embedText, parseVector } from './vectors.js'

export type StoredChunk = {
  id: string
  documentId: string
  chunkIndex: number
  pageStart: number | null
  pageEnd: number | null
  text: string
  vector: number[]
}

/** SQLite store for chunk vectors used by current-file retrieval. */
export class RetrievalRepository {
  constructor(private readonly database: DatabaseSync = db) {}

  saveVector(chunkId: string, documentId: string, text: string): void {
    this.database
      .prepare(
        `INSERT INTO chunk_vectors (chunk_id, document_id, vector_json)
         VALUES (?, ?, ?)
         ON CONFLICT(chunk_id) DO UPDATE SET vector_json = excluded.vector_json`,
      )
      .run(chunkId, documentId, JSON.stringify(embedText(text)))
  }

  listForDocuments(documentIds: string[]): StoredChunk[] {
    if (documentIds.length === 0) {
      return []
    }

    const placeholders = documentIds.map(() => '?').join(', ')
    const rows = this.database
      .prepare(
        `SELECT
           c.id,
           c.document_id,
           c.chunk_index,
           c.page_start,
           c.page_end,
           c.text_content,
           v.vector_json
         FROM document_chunks c
         LEFT JOIN chunk_vectors v ON v.chunk_id = c.id
         WHERE c.document_id IN (${placeholders})
         ORDER BY c.document_id, c.chunk_index`,
      )
      .all(...documentIds) as Array<{
      id: string
      document_id: string
      chunk_index: number
      page_start: number | null
      page_end: number | null
      text_content: string
      vector_json: string | null
    }>

    return rows.map((row) => ({
      id: row.id,
      documentId: row.document_id,
      chunkIndex: row.chunk_index,
      pageStart: row.page_start,
      pageEnd: row.page_end,
      text: row.text_content,
      vector: row.vector_json ? parseVector(row.vector_json) : embedText(row.text_content),
    }))
  }
}

export const retrievalRepository = new RetrievalRepository()

export function saveChunkVector(chunkId: string, documentId: string, text: string): void {
  retrievalRepository.saveVector(chunkId, documentId, text)
}

export function listChunksForDocuments(documentIds: string[]): StoredChunk[] {
  return retrievalRepository.listForDocuments(documentIds)
}
