import {
  retrieveCurrentDocumentChunks,
  type RetrievedDocumentContext,
} from './retrieve.js'
import type { StoredChunk } from './repository.js'

/** Ranks chunks inside each selected document. Retrieval never crosses document ids. */
export class RetrievalService {
  retrieve(prompt: string, chunks: StoredChunk[]): RetrievedDocumentContext[] {
    return retrieveCurrentDocumentChunks(prompt, chunks)
  }
}

export const retrievalService = new RetrievalService()
