import type { AnalyserChunk } from './types.js'

export const GROQ_TPM_LIMIT = 8000
export const GROQ_TPM_SAFE_BUDGET = 7000
export const GROQ_REQUEST_TOKEN_BUDGET = 4500
export const GROQ_EXTRACT_MAX_TOKENS = 700
export const GROQ_SUMMARY_MAX_TOKENS = 1000
export const GROQ_PASSAGE_CHARS = 1800
export const GROQ_SMALL_PASSAGE_CHARS = 3500
export const GROQ_FETCH_TIMEOUT_MS = 25_000
export const SMALL_DOC_CHAR_LIMIT = 12_000
export const SMALL_DOC_PAGE_LIMIT = 8

/** Small files are cheap enough for a Groq pass. Large reports stay on local extraction. */
export function isSmallDocument(input: {
  charCount?: number | null
  pageCount?: number | null
  chunks: Array<{ text: string; pageStart: number | null }>
}): boolean {
  const chars =
    input.charCount ?? input.chunks.reduce((sum, chunk) => sum + chunk.text.length, 0)
  const pages =
    input.pageCount ??
    input.chunks.reduce((max, chunk) => Math.max(max, chunk.pageStart ?? 0), 0)
  return chars <= SMALL_DOC_CHAR_LIMIT && pages <= SMALL_DOC_PAGE_LIMIT
}

type GroqMessage = {
  role: 'system' | 'user'
  content: string
}

let windowStartedAt = Date.now()
let usedInWindow = 0

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3) + 16
}

export function estimateRequestTokens(messages: GroqMessage[], maxTokens: number): number {
  const promptTokens = messages.reduce(
    (sum, message) => sum + estimateTokens(message.role) + estimateTokens(message.content),
    0,
  )
  return promptTokens + maxTokens + 80
}

export async function waitForGroqBudget(tokens: number): Promise<void> {
  const now = Date.now()
  if (now - windowStartedAt >= 60_000) {
    windowStartedAt = now
    usedInWindow = 0
  }

  if (usedInWindow + tokens > GROQ_TPM_SAFE_BUDGET) {
    const waitMs = Math.min(8_000, Math.max(400, 60_000 - (Date.now() - windowStartedAt) + 400))
    await new Promise((resolve) => {
      setTimeout(resolve, waitMs)
    })
    if (Date.now() - windowStartedAt >= 60_000) {
      windowStartedAt = Date.now()
      usedInWindow = 0
    }
  }

  usedInWindow += tokens
}

export function splitText(text: string, maxChars = GROQ_PASSAGE_CHARS): string[] {
  if (text.length <= maxChars) {
    return [text]
  }

  const parts: string[] = []
  for (let offset = 0; offset < text.length; offset += maxChars) {
    parts.push(text.slice(offset, offset + maxChars))
  }
  return parts
}

export function packDocumentChunks(
  chunks: AnalyserChunk[],
  maxChars = GROQ_PASSAGE_CHARS,
): AnalyserChunk[][] {
  const expanded: AnalyserChunk[] = []

  for (const chunk of chunks) {
    const parts = splitText(chunk.text, maxChars)
    parts.forEach((part, index) => {
      expanded.push({
        chunkIndex: chunk.chunkIndex,
        pageStart: chunk.pageStart,
        text: parts.length === 1 ? part : `${part}\n[part ${index + 1}/${parts.length}]`,
      })
    })
  }

  const batches: AnalyserChunk[][] = []
  let current: AnalyserChunk[] = []
  let used = 0

  for (const chunk of expanded) {
    if (current.length > 0 && used + chunk.text.length > maxChars) {
      batches.push(current)
      current = []
      used = 0
    }
    current.push(chunk)
    used += chunk.text.length
  }

  if (current.length > 0) {
    batches.push(current)
  }

  return batches.length > 0 ? batches : [[]]
}

export function compactJson(value: unknown, maxChars: number): string {
  const full = JSON.stringify(value)
  if (full.length <= maxChars) {
    return full
  }
  return JSON.stringify(value, (_key, item) => {
    if (typeof item === 'string' && item.length > 240) {
      return `${item.slice(0, 240)}…`
    }
    return item
  }).slice(0, maxChars)
}
