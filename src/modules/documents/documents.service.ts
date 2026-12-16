import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { badRequest, notFound } from '../../shared/http/errors.js'
import { createProcessLogger } from '../../infrastructure/logging/processLog.js'
import { localFileStore, type LocalFileStore } from '../../infrastructure/storage/LocalFileStore.js'
import { getExtension, MAX_FILES } from '../../shared/limits.js'
import { extractionService, type ExtractionService } from './extraction/ExtractionService.js'
import { documentValidator, type DocumentValidator } from './documents.validator.js'
import {
  documentRepository,
  type DocumentRecord,
  type DocumentRepository,
} from './documents.repository.js'
import { retrievalRepository, type RetrievalRepository } from '../retrieval/repository.js'

export type RejectedFile = {
  originalName: string
  error: string
}

export type UploadResult = {
  documents: DocumentRecord[]
  rejected: RejectedFile[]
}

const ID_PATTERN = /^[A-Za-z0-9._-]{8,128}$/

/**
 * Owns document upload, extraction, deletion, and public history mapping.
 * Controllers stay thin; this class is the reusable application layer.
 */
export class DocumentService {
  constructor(
    private readonly validator: DocumentValidator = documentValidator,
    private readonly documents: DocumentRepository = documentRepository,
    private readonly files: LocalFileStore = localFileStore,
    private readonly extraction: ExtractionService = extractionService,
    private readonly chunks: RetrievalRepository = retrievalRepository,
  ) {}

  publicDocument(document: DocumentRecord) {
    return {
      id: document.id,
      originalName: document.originalName,
      mimeType: document.mimeType,
      sizeBytes: document.sizeBytes,
      status: document.status,
      errorMessage: document.errorMessage,
      pageCount: document.pageCount,
      charCount: document.charCount,
      chunkCount: document.chunkCount,
      textExcerpt: document.textExcerpt,
      processingSteps: document.processingSteps,
      createdAt: document.createdAt,
    }
  }

  listPublicDocuments() {
    return this.documents.list().map((document) => this.publicDocument(document))
  }

  async uploadDocuments(files: Express.Multer.File[] | undefined): Promise<UploadResult> {
    if (!files || files.length === 0) {
      throw badRequest('NO_FILES', 'Upload at least one document.')
    }
    if (files.length > MAX_FILES) {
      throw badRequest('TOO_MANY_FILES', `You can upload up to ${MAX_FILES} files at once.`)
    }

    const documents: DocumentRecord[] = []
    const rejected: RejectedFile[] = []

    for (const file of files) {
      const originalName = path.basename(file.originalname || '') || 'unnamed file'
      if (!file.path) {
        rejected.push({
          originalName,
          error: 'The file was not stored. Try the upload again.',
        })
        continue
      }

      const validationError = this.validator.validate({
        originalName: file.originalname,
        mimeType: file.mimetype || 'application/octet-stream',
        sizeBytes: file.size,
      })
      if (validationError) {
        console.error(`[${originalName}] validate · failed · ${validationError}`)
        await this.files.delete(file.path)
        rejected.push({
          originalName,
          error: validationError,
        })
        continue
      }

      documents.push(await this.ingestFile(file))
    }

    if (documents.length === 0) {
      throw badRequest('NO_VALID_FILES', 'None of the uploaded files could be accepted.', {
        rejected,
      })
    }

    return { documents, rejected }
  }

  async deleteDocument(id: string): Promise<void> {
    this.assertId(id, 'DOCUMENT_NOT_FOUND', 'That document is not in the history.')
    const document = this.documents.getById(id)
    if (!document) {
      throw notFound('DOCUMENT_NOT_FOUND', 'That document is not in the history.')
    }

    await this.files.delete(document.storedPath)
    this.documents.deleteById(id)
  }

  async clearDocumentHistory(): Promise<void> {
    const documents = this.documents.list()
    await Promise.all(documents.map((document) => this.files.delete(document.storedPath)))
    this.documents.clearAll()
    await this.files.clear()
  }

  private async ingestFile(file: Express.Multer.File): Promise<DocumentRecord> {
    const originalName = path.basename(file.originalname)
    const extension = getExtension(originalName)
    const id = path.parse(file.filename).name
    const storedName = file.filename
    const storedPath = file.path

    this.documents.insert({
      id,
      originalName,
      storedName,
      storedPath,
      mimeType: file.mimetype || 'application/octet-stream',
      sizeBytes: file.size,
      status: 'received',
    })

    const logger = createProcessLogger(id, originalName)
    logger.step('receive', 'ok', `Accepted ${originalName} (${file.size} bytes).`)
    logger.step(
      'store',
      'ok',
      'Streamed the upload to local disk. The original file was not kept in request memory.',
    )
    this.documents.updateStatus(id, 'processing', null)

    try {
      logger.step('extract', 'started', 'Starting format-specific extraction.')
      const extracted = await this.extraction.extract(storedPath, extension, logger)
      this.documents.saveExtraction(id, extracted.text, extracted.pageCount, extracted.chunks.length)
      const storedChunks = extracted.chunks.map((chunk) => ({
        id: randomUUID(),
        chunkIndex: chunk.chunkIndex,
        pageStart: chunk.pageStart,
        pageEnd: chunk.pageEnd,
        text: chunk.text,
      }))
      this.documents.saveChunks(id, storedChunks)
      for (const chunk of storedChunks) {
        this.chunks.saveVector(chunk.id, id, chunk.text)
      }
      logger.step(
        'persist',
        'ok',
        `Saved ${extracted.text.length} characters across ${extracted.chunks.length} chunk(s).`,
      )
      this.documents.updateStatus(id, 'extracted', null)
      logger.step('complete', 'ok', 'Document processing finished.')
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'The document could not be read.'
      logger.step('extract', 'failed', message)
      this.documents.updateStatus(id, 'failed', message)
    }

    const saved = this.documents.getById(id)
    if (!saved) {
      throw new Error('The document was saved but could not be reloaded.')
    }
    return saved
  }

  private assertId(id: string, code: string, message: string): void {
    if (!id.trim() || !ID_PATTERN.test(id)) {
      throw notFound(code, message)
    }
  }
}

export const documentService = new DocumentService()

export function publicDocument(document: DocumentRecord) {
  return documentService.publicDocument(document)
}

export function listPublicDocuments() {
  return documentService.listPublicDocuments()
}

export function uploadDocuments(files: Express.Multer.File[] | undefined) {
  return documentService.uploadDocuments(files)
}

export function deleteDocument(id: string) {
  return documentService.deleteDocument(id)
}

export function clearDocumentHistory() {
  return documentService.clearDocumentHistory()
}
