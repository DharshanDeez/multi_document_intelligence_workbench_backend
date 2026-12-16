import { TEXT_CHUNK_CHARS } from '../../../shared/limits.js'

export type TextChunk = {
  chunkIndex: number
  pageStart: number | null
  pageEnd: number | null
  text: string
}

export function chunkPlainText(text: string): TextChunk[] {
  const chunks: TextChunk[] = []
  let index = 0

  for (let offset = 0; offset < text.length; offset += TEXT_CHUNK_CHARS) {
    chunks.push({
      chunkIndex: index,
      pageStart: null,
      pageEnd: null,
      text: text.slice(offset, offset + TEXT_CHUNK_CHARS),
    })
    index += 1
  }

  return chunks
}

export function chunkPdfPages(
  pages: Array<{ page: number; text: string }>,
): TextChunk[] {
  return pages.map((page, index) => ({
    chunkIndex: index,
    pageStart: page.page,
    pageEnd: page.page,
    text: page.text,
  }))
}
