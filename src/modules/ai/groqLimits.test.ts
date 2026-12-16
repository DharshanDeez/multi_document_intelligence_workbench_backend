import { describe, expect, it } from 'vitest'
import {
  estimateRequestTokens,
  isSmallDocument,
  packDocumentChunks,
  splitText,
} from './groqLimits.js'

describe('Groq request chunking', () => {
  it('splits oversized passages into smaller pieces', () => {
    const parts = splitText('A'.repeat(4000), 1800)
    expect(parts).toHaveLength(3)
    expect(parts[0]).toHaveLength(1800)
    expect(parts[2]).toHaveLength(400)
  })

  it('packs document chunks so one Groq call stays small', () => {
    const batches = packDocumentChunks(
      [
        { chunkIndex: 0, pageStart: 1, text: 'A'.repeat(1200) },
        { chunkIndex: 1, pageStart: 2, text: 'B'.repeat(1200) },
        { chunkIndex: 2, pageStart: 3, text: 'C'.repeat(400) },
      ],
      1800,
    )

    expect(batches.length).toBeGreaterThan(1)
    expect(batches.every((batch) => batch.reduce((sum, chunk) => sum + chunk.text.length, 0) <= 1800)).toBe(
      true,
    )
  })

  it('counts reserved completion tokens in the request budget', () => {
    const tokens = estimateRequestTokens(
      [
        { role: 'system', content: 'Extract facts.' },
        { role: 'user', content: 'Licence number: IE-44821' },
      ],
      700,
    )
    expect(tokens).toBeGreaterThan(700)
    expect(tokens).toBeLessThan(4500)
  })

  it('treats short documents as small and long reports as large', () => {
    expect(
      isSmallDocument({
        charCount: 10776,
        pageCount: 2,
        chunks: [{ text: 'resume', pageStart: 1 }],
      }),
    ).toBe(true)
    expect(
      isSmallDocument({
        charCount: 50753,
        pageCount: 53,
        chunks: [{ text: 'report', pageStart: 1 }],
      }),
    ).toBe(false)
  })
})
