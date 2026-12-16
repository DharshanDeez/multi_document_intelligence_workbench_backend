import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { env } from '../../config/env.js'
import { asyncHandler } from '../../shared/http/asyncHandler.js'
import { container } from '../../container.js'
import { MAX_FILE_BYTES, MAX_FILES } from '../../shared/limits.js'

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => {
      callback(null, env.uploadDir)
    },
    filename: (_req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase()
      callback(null, `${randomUUID()}${extension}`)
    },
  }),
  limits: {
    fileSize: MAX_FILE_BYTES,
    files: MAX_FILES,
  },
})

export const documentsRouter = Router()

documentsRouter.get('/documents', (req, res) => {
  container.documentController.list(req, res)
})

documentsRouter.delete(
  '/documents',
  asyncHandler(async (req, res) => {
    await container.documentController.clear(req, res)
  }),
)

documentsRouter.delete(
  '/documents/:id',
  asyncHandler(async (req, res) => {
    await container.documentController.remove(req, res)
  }),
)

documentsRouter.post(
  '/documents',
  upload.array('files', MAX_FILES),
  asyncHandler(async (req, res) => {
    await container.documentController.upload(req, res)
  }),
)
