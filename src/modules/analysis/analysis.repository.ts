import type { DatabaseSync } from 'node:sqlite'
import { db } from '../../infrastructure/db/client.js'
import type { AnalysisResult } from '../ai/types.js'

/** SQLite persistence for analysis runs, linked documents, and findings. */
export class AnalysisRepository {
  constructor(private readonly database: DatabaseSync = db) {}

  insertRun(input: { id: string; prompt: string; status: string; provider: string }): void {
    this.database
      .prepare(
        `INSERT INTO analysis_runs (id, prompt, status, provider)
         VALUES (?, ?, ?, ?)`,
      )
      .run(input.id, input.prompt, input.status, input.provider)
  }

  linkDocuments(analysisId: string, documentIds: string[]): void {
    const insert = this.database.prepare(
      `INSERT INTO analysis_documents (analysis_id, document_id) VALUES (?, ?)`,
    )
    for (const documentId of documentIds) {
      insert.run(analysisId, documentId)
    }
  }

  saveResult(result: AnalysisResult): void {
    this.database
      .prepare(
        `UPDATE analysis_runs
         SET status = ?, provider = ?, result_json = ?, error_message = ?
         WHERE id = ?`,
      )
      .run(result.status, result.provider, JSON.stringify(result), result.errorMessage, result.id)

    const insertFinding = this.database.prepare(
      `INSERT INTO findings (
        id, analysis_id, document_id, finding_type, kind, content, source_quote
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )

    for (const item of result.keyValues) {
      insertFinding.run(
        crypto.randomUUID(),
        result.id,
        item.source.documentId,
        'key-value',
        item.kind,
        `${item.field}: ${item.value}`,
        item.source.quote,
      )
    }

    for (const item of result.discrepancies) {
      insertFinding.run(
        crypto.randomUUID(),
        result.id,
        item.sources[0]?.documentId ?? null,
        'discrepancy',
        item.kind,
        item.detail,
        item.sources[0]?.quote ?? null,
      )
    }

    for (const item of result.missingInformation) {
      insertFinding.run(
        crypto.randomUUID(),
        result.id,
        item.sources[0]?.documentId ?? null,
        'missing',
        item.kind,
        item.detail,
        null,
      )
    }
  }

  markFailed(id: string, message: string): void {
    this.database
      .prepare(`UPDATE analysis_runs SET status = 'failed', error_message = ? WHERE id = ?`)
      .run(message, id)
  }

  getResult(id: string): AnalysisResult | null {
    const row = this.database
      .prepare(`SELECT result_json FROM analysis_runs WHERE id = ?`)
      .get(id) as { result_json: string | null } | undefined

    if (!row?.result_json) {
      return null
    }

    try {
      return JSON.parse(row.result_json) as AnalysisResult
    } catch {
      return null
    }
  }
}

export const analysisRepository = new AnalysisRepository()

export function insertAnalysisRun(input: {
  id: string
  prompt: string
  status: string
  provider: string
}): void {
  analysisRepository.insertRun(input)
}

export function linkAnalysisDocuments(analysisId: string, documentIds: string[]): void {
  analysisRepository.linkDocuments(analysisId, documentIds)
}

export function saveAnalysisResult(result: AnalysisResult): void {
  analysisRepository.saveResult(result)
}

export function markAnalysisFailed(id: string, message: string): void {
  analysisRepository.markFailed(id, message)
}

export function getAnalysisResult(id: string): AnalysisResult | null {
  return analysisRepository.getResult(id)
}
