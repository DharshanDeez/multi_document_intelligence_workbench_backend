import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

function optional(name: string, fallback = ''): string {
  return process.env[name]?.trim() || fallback
}

function resolveFromBackend(value: string): string {
  return path.isAbsolute(value) ? value : path.join(backendRoot, value)
}

export const env = {
  port: Number(optional('PORT', '4000')),
  corsOrigin: optional('CORS_ORIGIN', 'http://localhost:5173'),
  sqlitePath: resolveFromBackend(optional('SQLITE_PATH', 'data/app.db')),
  uploadDir: resolveFromBackend(optional('UPLOAD_DIR', 'data/uploads')),
  aiProvider: optional('AI_PROVIDER', 'auto'),
  groqApiKey: optional('GROQ_API_KEY'),
  groqModel: optional('GROQ_MODEL', 'openai/gpt-oss-120b'),
  xaiApiKey: optional('XAI_API_KEY'),
  xaiModel: optional('XAI_MODEL', 'grok-4.7'),
}
