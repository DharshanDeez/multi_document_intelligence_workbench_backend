import type { ProcessLogger } from '../../../infrastructure/logging/processLog.js'
import type { TextChunk } from './chunkText.js'

export type ExtractionResult = {
  text: string
  pageCount: number | null
  chunks: TextChunk[]
}

/** Strategy contract for one file format. */
export interface DocumentExtractor {
  supports(extension: string): boolean
  extract(filePath: string, logger: ProcessLogger): Promise<ExtractionResult>
}
