import { createReadStream } from 'node:fs'
import { STREAM_CHUNK_BYTES } from '../../shared/limits.js'

export type StreamReadResult = {
  buffer: Buffer
  bytesRead: number
  bufferCount: number
}

export async function readStreamToBuffer(filePath: string): Promise<StreamReadResult> {
  const chunks: Buffer[] = []
  let bytesRead = 0
  let bufferCount = 0
  const stream = createReadStream(filePath, { highWaterMark: STREAM_CHUNK_BYTES })

  for await (const chunk of stream) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    chunks.push(buffer)
    bytesRead += buffer.length
    bufferCount += 1
  }

  return {
    buffer: Buffer.concat(chunks),
    bytesRead,
    bufferCount,
  }
}
