import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { analyserFactory, type AnalyserFactory } from '../ai/Analyser.js'
import {
  buildCopyText,
  compareDocumentAnalyses,
  retrievalSummary,
} from '../ai/mockAnalyzer.js'
import type { AnalysisResult, DocumentAnalysis } from '../ai/types.js'
import { badRequest, notFound } from '../../shared/http/errors.js'
import {
  documentRepository,
  type DocumentRepository,
} from '../documents/documents.repository.js'
import { MAX_FILES, MAX_PROMPT_CHARS, MIN_PROMPT_CHARS } from '../../shared/limits.js'
import { retrievalRepository, type RetrievalRepository } from '../retrieval/repository.js'
import { retrievalService, type RetrievalService } from '../retrieval/RetrievalService.js'
import {
  analysisRepository,
  type AnalysisRepository,
} from './analysis.repository.js'

const requestSchema = z.object({
  prompt: z.string().trim().min(MIN_PROMPT_CHARS).max(MAX_PROMPT_CHARS),
  documentIds: z.array(z.string().min(1)).max(MAX_FILES).optional(),
})

const ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/

/**
 * Runs independent document analysis, then a collective comparison.
 * Retrieval stays scoped to the selected current uploads.
 */
export class AnalysisService {
  constructor(
    private readonly documents: DocumentRepository = documentRepository,
    private readonly analyses: AnalysisRepository = analysisRepository,
    private readonly chunks: RetrievalRepository = retrievalRepository,
    private readonly retrieval: RetrievalService = retrievalService,
    private readonly analysers: AnalyserFactory = analyserFactory,
  ) {}

  async createAnalysis(body: unknown): Promise<AnalysisResult> {
    if (body == null || typeof body !== 'object') {
      throw badRequest('INVALID_ANALYSIS', 'Provide a prompt between 3 and 2000 characters.')
    }

    const parsed = requestSchema.safeParse(body)
    if (!parsed.success) {
      throw badRequest('INVALID_ANALYSIS', 'Provide a prompt between 3 and 2000 characters.')
    }

    const available = this.documents.list()
    const requestedIds = parsed.data.documentIds ?? []
    const uniqueIds = [...new Set(requestedIds)]
    const selectedIds =
      uniqueIds.length > 0
        ? uniqueIds
        : available
            .filter((document) => document.status === 'extracted')
            .map((document) => document.id)

    if (selectedIds.length === 0) {
      throw badRequest(
        'NO_EXTRACTED_DOCUMENTS',
        'Upload and extract at least one readable document first.',
      )
    }

    const selected = selectedIds.map((id) => {
      const document = this.documents.getById(id)
      if (!document) {
        throw badRequest(
          'DOCUMENT_NOT_FOUND',
          'One of the selected documents is not in the current history.',
        )
      }
      return document
    })

    const extracted = selected
      .filter((document) => document.status === 'extracted')
      .sort((left, right) => (left.charCount ?? 0) - (right.charCount ?? 0))
    if (extracted.length === 0) {
      throw badRequest(
        'NO_EXTRACTED_DOCUMENTS',
        'None of the selected documents have extractable text.',
      )
    }

    const analysisId = randomUUID()
    const analyser = this.analysers.create()
    this.analyses.insertRun({
      id: analysisId,
      prompt: parsed.data.prompt,
      status: 'running',
      provider: analyser.id,
    })
    this.analyses.linkDocuments(
      analysisId,
      extracted.map((document) => document.id),
    )

    try {
      const chunks = this.chunks.listForDocuments(extracted.map((document) => document.id))
      const retrieved = this.retrieval.retrieve(parsed.data.prompt, chunks)

      const analyses: DocumentAnalysis[] = []
      for (const document of extracted) {
        const context = retrieved.find((item) => item.documentId === document.id)
        analyses.push(
          await analyser.analyseDocument({
            documentId: document.id,
            documentName: document.originalName,
            prompt: parsed.data.prompt,
            chunks: (context?.chunks ?? []).map((chunk) => ({
              chunkIndex: chunk.chunkIndex,
              pageStart: chunk.pageStart,
              text: chunk.text,
            })),
          }),
        )
      }

      const compared = compareDocumentAnalyses(parsed.data.prompt, analyses)
      const summary = await analyser.writeSummary({
        prompt: parsed.data.prompt,
        analyses,
        excerpts: extracted.map((document) => ({
          documentName: document.originalName,
          text:
            retrieved.find((item) => item.documentId === document.id)?.text.slice(0, 1200) ?? '',
        })),
        compared,
      })
      const resultWithoutCopy = {
        id: analysisId,
        prompt: parsed.data.prompt,
        provider: analyser.id,
        status: 'completed' as const,
        ...compared,
        summary,
        documents: selected.map((document) => ({
          id: document.id,
          originalName: document.originalName,
          status: document.status,
        })),
        retrieval: retrievalSummary(extracted, retrieved),
        createdAt: new Date().toISOString(),
        errorMessage: null,
      }

      const result: AnalysisResult = {
        ...resultWithoutCopy,
        copyText: buildCopyText(resultWithoutCopy),
      }

      this.analyses.saveResult(result)
      return result
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'The analysis could not be completed.'
      this.analyses.markFailed(analysisId, message)
      throw badRequest('ANALYSIS_FAILED', message)
    }
  }

  readAnalysis(id: string): AnalysisResult {
    if (!id.trim() || !ID_PATTERN.test(id)) {
      throw notFound('ANALYSIS_NOT_FOUND', 'That analysis result was not found.')
    }
    const result = this.analyses.getResult(id)
    if (!result) {
      throw notFound('ANALYSIS_NOT_FOUND', 'That analysis result was not found.')
    }
    return result
  }
}

export const analysisService = new AnalysisService()

export function createAnalysis(body: unknown) {
  return analysisService.createAnalysis(body)
}

export function readAnalysis(id: string) {
  return analysisService.readAnalysis(id)
}
