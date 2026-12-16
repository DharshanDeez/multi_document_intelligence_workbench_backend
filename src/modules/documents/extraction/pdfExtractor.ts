import { PDFParse } from 'pdf-parse'
import { MAX_PDF_PAGES, PDF_PAGE_BATCH } from '../../../shared/limits.js'
import { readStreamToBuffer } from '../../../infrastructure/storage/streamFile.js'
import type { ProcessLogger } from '../../../infrastructure/logging/processLog.js'

export type ExtractedPdf = {
  text: string
  pageCount: number
  pages: Array<{ page: number; text: string }>
}

function pageWindow(start: number, end: number): number[] {
  const pages: number[] = []
  for (let page = start; page <= end; page += 1) {
    pages.push(page)
  }
  return pages
}

export async function extractPdfFromFile(
  filePath: string,
  logger: ProcessLogger,
): Promise<ExtractedPdf> {
  logger.step(
    'read-stream',
    'started',
    'Reading the PDF from disk in 64 KB stream buffers. The parser needs the assembled file, so those buffers are joined after the stream finishes.',
  )
  const streamed = await readStreamToBuffer(filePath)
  logger.step(
    'read-stream',
    'ok',
    `PDF stream finished at ${streamed.bytesRead} bytes across ${streamed.bufferCount} stream buffer(s).`,
  )

  const parser = new PDFParse({ data: streamed.buffer })

  try {
    logger.step('pdf-info', 'started', 'Reading PDF metadata and page count.')
    const info = await parser.getInfo()
    const pageCount = info.total
    logger.step('pdf-info', 'ok', `PDF has ${pageCount} page(s).`)

    if (pageCount > MAX_PDF_PAGES) {
      throw new Error(
        `This PDF has ${pageCount} pages. The workbench processes up to ${MAX_PDF_PAGES} pages per file.`,
      )
    }

    const pages: Array<{ page: number; text: string }> = []

    for (let start = 1; start <= pageCount; start += PDF_PAGE_BATCH) {
      const end = Math.min(pageCount, start + PDF_PAGE_BATCH - 1)
      logger.step(
        'pdf-pages',
        'started',
        `Extracting text from pages ${start}-${end} of ${pageCount}.`,
      )
      const result = await parser.getText({ partial: pageWindow(start, end) })
      for (const page of result.pages) {
        pages.push({ page: page.num, text: page.text })
      }
      logger.step('pdf-pages', 'ok', `Finished pages ${start}-${end}.`)
    }

    const text = pages.map((page) => page.text).join('\n\n')
    return { text, pageCount, pages }
  } finally {
    await parser.destroy()
  }
}

export async function extractPdfText(buffer: Buffer): Promise<ExtractedPdf> {
  const parser = new PDFParse({ data: buffer })

  try {
    const result = await parser.getText()
    return {
      text: result.text,
      pageCount: result.total,
      pages: result.pages.map((page) => ({
        page: page.num,
        text: page.text,
      })),
    }
  } finally {
    await parser.destroy()
  }
}
