import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { db } from './client.js'

function schemaFileCandidates(): string[] {
  const here = path.dirname(fileURLToPath(import.meta.url))
  return [
    path.join(here, 'schema.sql'),
    path.join(process.cwd(), 'src', 'infrastructure', 'db', 'schema.sql'),
  ]
}

export async function migrateDatabase(): Promise<void> {
  const schemaPath = (
    await Promise.all(
      schemaFileCandidates().map(async (candidate) => {
        try {
          await readFile(candidate, 'utf8')
          return candidate
        } catch {
          return null
        }
      }),
    )
  ).find((candidate): candidate is string => candidate !== null)

  if (!schemaPath) {
    throw new Error('Could not find schema.sql')
  }

  const schema = await readFile(schemaPath, 'utf8')
  db.exec(schema)

  for (const statement of [
    'ALTER TABLE document_extractions ADD COLUMN char_count INTEGER',
    'ALTER TABLE document_extractions ADD COLUMN chunk_count INTEGER',
    'ALTER TABLE analysis_runs ADD COLUMN provider TEXT',
    'ALTER TABLE analysis_runs ADD COLUMN result_json TEXT',
    'ALTER TABLE analysis_runs ADD COLUMN error_message TEXT',
  ]) {
    try {
      db.exec(statement)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : ''
      if (!message.includes('duplicate column name')) {
        throw error
      }
    }
  }
}

const isDirectRun = Boolean(
  process.argv[1] && /(?:^|[\\/])migrate\.(ts|js)$/.test(process.argv[1]),
)

if (isDirectRun) {
  migrateDatabase()
    .then(() => {
      db.close()
      console.log('SQLite schema is ready.')
    })
    .catch((error: unknown) => {
      console.error(error)
      db.close()
      process.exit(1)
    })
}
