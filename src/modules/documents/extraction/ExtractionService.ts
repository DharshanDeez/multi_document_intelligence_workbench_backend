import { detectFormat } from '../../../shared/limits.js'
import type { ProcessLogger } from '../../../infrastructure/logging/processLog.js'
import { PdfExtractor } from './pdf.extractor.js'
import { TextExtractor } from './text.extractor.js'
import type { DocumentExtractor, ExtractionResult } from './types.js'

/** Chooses the extractor for one file. Documents are never mixed during extraction. */
export class ExtractionService {
  constructor(
    private readonly extractors: DocumentExtractor[] = [new PdfExtractor(), new TextExtractor()],
  ) {}

  async extract(
    filePath: string,
    extension: string,
    logger: ProcessLogger,
  ): Promise<ExtractionResult> {
    const format = detectFormat(extension)
    logger.step('detect-format', 'ok', `Detected format: ${format ?? 'unknown'}.`)

    const extractor = this.extractors.find((candidate) => candidate.supports(extension))
    if (!extractor) {
      throw new Error('This file type is not supported.')
    }

    return extractor.extract(filePath, logger)
  }
}

export const extractionService = new ExtractionService()

export async function extractDocumentFromFile(
  filePath: string,
  extension: string,
  logger: ProcessLogger,
): Promise<ExtractionResult> {
  return extractionService.extract(filePath, extension, logger)
}
