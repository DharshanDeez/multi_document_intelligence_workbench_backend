import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import { analysesRouter } from './modules/analysis/analysis.routes.js'
import { documentsRouter } from './modules/documents/documents.routes.js'
import { healthRouter } from './modules/health/health.routes.js'
import { errorHandler, notFoundHandler } from './shared/http/errorHandler.js'

/**
 * Builds the Express application without binding a port.
 * Tests and the process entrypoint can both reuse this factory.
 */
export function createApp() {
  const app = express()

  app.use(
    cors({
      origin: env.corsOrigin,
    }),
  )
  app.use(express.json({ limit: '2mb' }))
  app.use('/api', healthRouter)
  app.use('/api', documentsRouter)
  app.use('/api', analysesRouter)
  app.use('/api', notFoundHandler)
  app.use(errorHandler)

  return app
}
