import {
  MAX_ANALYSIS_CHARS_PER_DOC,
  MAX_RETRIEVED_CHUNKS_PER_DOC,
} from '../../shared/limits.js'
import { cosineSimilarity, embedText, tokenize } from './vectors.js'
import type { StoredChunk } from './repository.js'

export type RetrievedDocumentContext = {
  documentId: string
  chunks: StoredChunk[]
  text: string
}

function lexicalScore(prompt: string, text: string): number {
  const promptTokens = new Set(tokenize(prompt))
  if (promptTokens.size === 0) {
    return 0
  }

  const textTokens = tokenize(text)
  let hits = 0
  for (const token of textTokens) {
    if (promptTokens.has(token)) {
      hits += 1
    }
  }
  return hits / promptTokens.size
}

export function retrieveCurrentDocumentChunks(
  prompt: string,
  chunks: StoredChunk[],
): RetrievedDocumentContext[] {
  const promptVector = embedText(prompt)
  const byDocument = new Map<string, StoredChunk[]>()

  for (const chunk of chunks) {
    const current = byDocument.get(chunk.documentId) ?? []
    current.push(chunk)
    byDocument.set(chunk.documentId, current)
  }

  const retrieved: RetrievedDocumentContext[] = []

  for (const [documentId, documentChunks] of byDocument) {
    const ranked = [...documentChunks].sort((left, right) => {
      const leftScore =
        cosineSimilarity(promptVector, left.vector) + lexicalScore(prompt, left.text)
      const rightScore =
        cosineSimilarity(promptVector, right.vector) + lexicalScore(prompt, right.text)
      return rightScore - leftScore
    })

    const selected: StoredChunk[] = []
    let usedChars = 0

    for (const chunk of ranked) {
      if (selected.length >= MAX_RETRIEVED_CHUNKS_PER_DOC) {
        break
      }
      if (usedChars + chunk.text.length > MAX_ANALYSIS_CHARS_PER_DOC && selected.length > 0) {
        continue
      }
      selected.push(chunk)
      usedChars += chunk.text.length
    }

    const firstChunk = documentChunks.find((chunk) => chunk.chunkIndex === 0)
    if (firstChunk && !selected.some((chunk) => chunk.id === firstChunk.id)) {
      selected.unshift(firstChunk)
      if (selected.length > MAX_RETRIEVED_CHUNKS_PER_DOC) {
        selected.pop()
      }
    }

    selected.sort((left, right) => left.chunkIndex - right.chunkIndex)
    retrieved.push({
      documentId,
      chunks: selected,
      text: selected.map((chunk) => chunk.text).join('\n\n'),
    })
  }

  return retrieved
}
