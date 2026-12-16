import { createReadStream } from 'node:fs'
import { STREAM_CHUNK_BYTES } from '../../../shared/limits.js'
import type { ProcessLogger } from '../../../infrastructure/logging/processLog.js'
import { chunkPlainText } from './chunkText.js'
import type { DocumentExtractor, ExtractionResult } from './types.js'

const TEXT_EXTENSIONS = new Set(['.txt', '.csv', '.md'])

/** Streamed text, CSV, and Markdown extractor. Binary null bytes are rejected. */
export class TextExtractor implements DocumentExtractor {
  supports(extension: string): boolean {
    return TEXT_EXTENSIONS.has(extension)
  }

  async extract(filePath: string, logger: ProcessLogger): Promise<ExtractionResult> {
    const text = await this.readTextFileAsStream(filePath, logger)
    const chunks = chunkPlainText(text)
    logger.step(
      'chunk',
      'ok',
      `Split the text into ${chunks.length} chunk(s) of up to 4000 characters.`,
    )
    return {
      text,
      pageCount: null,
      chunks,
    }
  }

  private async readTextFileAsStream(filePath: string, logger: ProcessLogger): Promise<string> {
    logger.step(
      'read-stream',
      'started',
      `Reading the text file in stream buffers of up to ${STREAM_CHUNK_BYTES / 1024} KB.`,
    )

    const decoder = new TextDecoder('utf-8')
    let text = ''
    let bytesRead = 0
    let bufferCount = 0
    const stream = createReadStream(filePath, { highWaterMark: STREAM_CHUNK_BYTES })

    for await (const chunk of stream) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      if (buffer.includes(0)) {
        throw new Error('The file does not look like readable text.')
      }
      text += decoder.decode(buffer, { stream: true })
      bytesRead += buffer.length
      bufferCount += 1
    }

    text += decoder.decode()
    text = text.replace(/^\uFEFF/, '')

    if (!text.trim()) {
      throw new Error('The file is empty or has no readable text.')
    }

    logger.step(
      'read-stream',
      'ok',
      `Text stream finished at ${bytesRead} bytes across ${bufferCount} stream buffer(s).`,
    )
    return text
  }
}
