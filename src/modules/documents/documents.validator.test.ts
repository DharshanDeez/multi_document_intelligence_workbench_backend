import { describe, expect, it } from 'vitest'
import { DocumentValidator } from './documents.validator.js'
import { detectFormat, getExtension, isAllowedExtension } from '../../shared/limits.js'

describe('upload format rules', () => {
  it('accepts PDF and text formats and rejects executables', () => {
    expect(isAllowedExtension(getExtension('application.pdf'))).toBe(true)
    expect(isAllowedExtension(getExtension('notes.txt'))).toBe(true)
    expect(detectFormat('.csv')).toBe('text')
    expect(isAllowedExtension(getExtension('payload.exe'))).toBe(false)
  })

  it('rejects video and audio files with a clear message', () => {
    const validator = new DocumentValidator()

    expect(
      validator.validate({
        originalName: 'clip.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 1200,
      }),
    ).toBe('Video files cannot be uploaded. Use PDF, TXT, CSV, or MD documents.')

    expect(
      validator.validate({
        originalName: 'voice.mp3',
        mimeType: 'audio/mpeg',
        sizeBytes: 1200,
      }),
    ).toBe('Audio files cannot be uploaded. Use PDF, TXT, CSV, or MD documents.')
  })
})
