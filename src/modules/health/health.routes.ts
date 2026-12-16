import { Router } from 'express'
import { asyncHandler } from '../../shared/http/asyncHandler.js'
import { container } from '../../container.js'

export const healthRouter = Router()

healthRouter.get(
  '/health',
  asyncHandler(async (req, res) => {
    await container.healthController.read(req, res)
  }),
)
