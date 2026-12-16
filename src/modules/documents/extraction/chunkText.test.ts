import { describe, expect, it } from 'vitest'
import { chunkPdfPages, chunkPlainText } from './chunkText.js'
import { TEXT_CHUNK_CHARS } from '../../../shared/limits.js'

describe('long document chunking', () => {
  it('splits plain text into 4000-character chunks without mixing documents', () => {
    const text = 'A'.repeat(TEXT_CHUNK_CHARS + 25)
    const chunks = chunkPlainText(text)

    expect(chunks).toHaveLength(2)
    expect(chunks[0]?.text).toHaveLength(TEXT_CHUNK_CHARS)
    expect(chunks[1]?.text).toHaveLength(25)
    expect(chunks[0]?.pageStart).toBeNull()
    expect(chunks[1]?.chunkIndex).toBe(1)
  })

  it('keeps one PDF chunk per page so a long book stays page-addressable', () => {
    const pages = Array.from({ length: 12 }, (_, index) => ({
      page: index + 1,
      text: `Page ${index + 1} content`,
    }))

    const chunks = chunkPdfPages(pages)

    expect(chunks).toHaveLength(12)
    expect(chunks[0]).toMatchObject({ chunkIndex: 0, pageStart: 1, pageEnd: 1 })
    expect(chunks[11]).toMatchObject({ chunkIndex: 11, pageStart: 12, pageEnd: 12 })
  })
})
