import { VECTOR_DIMENSIONS } from '../../shared/limits.js'

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((token) => token.length > 1)
}

function hashToken(token: string): number {
  let hash = 2166136261
  for (let index = 0; index < token.length; index += 1) {
    hash ^= token.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function embedText(text: string): number[] {
  const vector = new Array<number>(VECTOR_DIMENSIONS).fill(0)
  for (const token of tokenize(text)) {
    const slot = hashToken(token) % VECTOR_DIMENSIONS
    vector[slot] += 1
  }

  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0))
  if (magnitude === 0) {
    return vector
  }
  return vector.map((value) => value / magnitude)
}

export function cosineSimilarity(left: number[], right: number[]): number {
  const length = Math.min(left.length, right.length)
  let score = 0
  for (let index = 0; index < length; index += 1) {
    score += (left[index] ?? 0) * (right[index] ?? 0)
  }
  return score
}

export function parseVector(value: string): number[] {
  const parsed = JSON.parse(value) as unknown
  if (!Array.isArray(parsed)) {
    return embedText('')
  }
  return parsed.map((item) => (typeof item === 'number' ? item : 0))
}
