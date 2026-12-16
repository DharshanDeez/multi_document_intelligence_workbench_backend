import { createApp } from './app.js'
import { env } from './config/env.js'
import { migrateDatabase } from './infrastructure/db/migrate.js'
import { ensureUploadDir } from './infrastructure/storage/localFiles.js'

const app = createApp()
const port = Number.isFinite(env.port) ? env.port : 4000

await ensureUploadDir()
await migrateDatabase()

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
})
