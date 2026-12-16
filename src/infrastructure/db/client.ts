import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { env } from '../../config/env.js'

mkdirSync(path.dirname(env.sqlitePath), { recursive: true })

export const db = new DatabaseSync(env.sqlitePath)

db.exec('PRAGMA foreign_keys = ON')
db.exec('PRAGMA journal_mode = WAL')

export function pingDatabase(): 'connected' | 'error' {
  try {
    db.prepare('SELECT 1 AS ok').get()
    return 'connected'
  } catch {
    return 'error'
  }
}
