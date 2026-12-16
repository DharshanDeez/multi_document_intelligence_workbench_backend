import { randomUUID } from 'node:crypto'
import { documentRepository, type DocumentRepository } from '../../modules/documents/documents.repository.js'

export type ProcessStatus = 'started' | 'ok' | 'failed'

export type ProcessLogger = {
  step: (step: string, status: ProcessStatus, message: string) => void
}

/** Writes one processing step to the console and to SQLite for that document only. */
export class DocumentProcessLogger implements ProcessLogger {
  constructor(
    private readonly documentId: string,
    private readonly originalName: string,
    private readonly repository: DocumentRepository = documentRepository,
  ) {}

  step(step: string, status: ProcessStatus, message: string): void {
    const line = `[${this.originalName}] ${step} · ${status} · ${message}`
    if (status === 'failed') {
      console.error(line)
    } else {
      console.log(line)
    }

    this.repository.insertProcessingEvent({
      id: randomUUID(),
      documentId: this.documentId,
      step,
      status,
      message,
    })
  }
}

export function createProcessLogger(documentId: string, originalName: string): ProcessLogger {
  return new DocumentProcessLogger(documentId, originalName)
}
