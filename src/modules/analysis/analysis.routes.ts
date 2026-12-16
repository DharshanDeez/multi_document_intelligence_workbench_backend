import { Router } from 'express'
import { asyncHandler } from '../../shared/http/asyncHandler.js'
import { container } from '../../container.js'

export const analysesRouter = Router()

analysesRouter.post(
  '/analyses',
  asyncHandler(async (req, res) => {
    req.setTimeout(90_000)
    res.setTimeout(90_000)
    await container.analysisController.create(req, res)
  }),
)

analysesRouter.get(
  '/analyses/:id',
  asyncHandler(async (req, res) => {
    container.analysisController.read(req, res)
  }),
)
