import { extractPdfFromFile } from './pdfExtractor.js'
import { chunkPdfPages } from './chunkText.js'
import type { ProcessLogger } from '../../../infrastructure/logging/processLog.js'
import type { DocumentExtractor, ExtractionResult } from './types.js'

/** PDF extractor. Scanned files without a text layer fail with a readable error. */
export class PdfExtractor implements DocumentExtractor {
  supports(extension: string): boolean {
    return extension === '.pdf'
  }

  async extract(filePath: string, logger: ProcessLogger): Promise<ExtractionResult> {
    const extracted = await extractPdfFromFile(filePath, logger)
    if (!extracted.text.trim()) {
      throw new Error('The PDF has no extractable text. Scanned files need OCR.')
    }

    const chunks = chunkPdfPages(extracted.pages)
    logger.step(
      'chunk',
      'ok',
      `Split the PDF into ${chunks.length} page chunk(s) for later analysis.`,
    )
    return {
      text: extracted.text,
      pageCount: extracted.pageCount,
      chunks,
    }
  }
}
