import type { Request, Response } from 'express'
import { analysisService, type AnalysisService } from './analysis.service.js'

/** HTTP adapter for creating and reading analysis results. */
export class AnalysisController {
  constructor(private readonly analyses: AnalysisService = analysisService) {}

  async create(req: Request, res: Response): Promise<void> {
    const result = await this.analyses.createAnalysis(req.body)
    res.status(201).json(result)
  }

  read(req: Request, res: Response): void {
    res.json(this.analyses.readAnalysis(String(req.params.id ?? '')))
  }
}

export const analysisController = new AnalysisController()
