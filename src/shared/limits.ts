import path from 'node:path'

export const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.csv', '.md'] as const

export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number]

export const MAX_FILES = 10
export const MAX_FILE_BYTES = 50 * 1024 * 1024
export const STREAM_CHUNK_BYTES = 64 * 1024
export const PDF_PAGE_BATCH = 10
export const TEXT_CHUNK_CHARS = 4000
export const MAX_PDF_PAGES = 200
export const MAX_PROMPT_CHARS = 2000
export const MIN_PROMPT_CHARS = 3
export const MAX_RETRIEVED_CHUNKS_PER_DOC = 6
export const MAX_ANALYSIS_CHARS_PER_DOC = 12000
export const VECTOR_DIMENSIONS = 64

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/csv',
  'application/vnd.ms-excel',
  'application/octet-stream',
])

export function getExtension(originalName: string): string {
  return path.extname(originalName).toLowerCase()
}

export function isAllowedExtension(extension: string): extension is AllowedExtension {
  return ALLOWED_EXTENSIONS.includes(extension as AllowedExtension)
}

export function isAllowedMimeType(mimeType: string): boolean {
  return ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())
}

export function detectFormat(extension: string): 'pdf' | 'text' | null {
  if (extension === '.pdf') {
    return 'pdf'
  }
  if (extension === '.txt' || extension === '.csv' || extension === '.md') {
    return 'text'
  }
  return null
}
