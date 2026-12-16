import path from 'node:path'
import {
  getExtension,
  isAllowedExtension,
  isAllowedMimeType,
  MAX_FILE_BYTES,
} from '../../shared/limits.js'

const VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.mov',
  '.avi',
  '.mkv',
  '.webm',
  '.wmv',
  '.m4v',
  '.mpeg',
  '.mpg',
  '.3gp',
])

const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.m4a',
  '.aac',
  '.ogg',
  '.flac',
  '.wma',
  '.opus',
  '.aiff',
])

const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.svg',
  '.heic',
  '.tif',
  '.tiff',
])

export type UploadCandidate = {
  originalName: string
  mimeType: string
  sizeBytes: number
}

/**
 * Validates one uploaded file before extraction.
 * The frontend already blocks the same cases; this class is the server-side safety check.
 */
export class DocumentValidator {
  validate(file: UploadCandidate): string | null {
    const originalName = path.basename(file.originalName || '')
    const extension = getExtension(originalName)
    const mimeType = (file.mimeType || 'application/octet-stream').toLowerCase()

    if (!originalName || originalName === '.' || originalName === '..') {
      return 'The file name is not valid.'
    }
    if (originalName.includes('\0')) {
      return 'The file name is not valid.'
    }

    const mediaError = this.mediaError(extension, mimeType)
    if (mediaError) {
      return mediaError
    }

    if (!isAllowedExtension(extension)) {
      return 'Unsupported file type. Use PDF, TXT, CSV, or MD.'
    }
    if (!isAllowedMimeType(mimeType)) {
      return 'This file type is not supported. Use PDF, TXT, CSV, or MD.'
    }
    if (file.sizeBytes <= 0) {
      return 'The file is empty.'
    }
    if (file.sizeBytes > MAX_FILE_BYTES) {
      return 'The file is larger than 50 MB.'
    }
    return null
  }

  private mediaError(extension: string, mimeType: string): string | null {
    if (mimeType.startsWith('video/') || VIDEO_EXTENSIONS.has(extension)) {
      return 'Video files cannot be uploaded. Use PDF, TXT, CSV, or MD documents.'
    }
    if (mimeType.startsWith('audio/') || AUDIO_EXTENSIONS.has(extension)) {
      return 'Audio files cannot be uploaded. Use PDF, TXT, CSV, or MD documents.'
    }
    if (mimeType.startsWith('image/') || IMAGE_EXTENSIONS.has(extension)) {
      return 'Image files cannot be uploaded. Use PDF, TXT, CSV, or MD documents.'
    }
    return null
  }
}

export const documentValidator = new DocumentValidator()
