import type { Request, Response } from 'express'
import type { HealthService } from './health.service.js'

export class HealthController {
  constructor(private readonly health: HealthService) {}

  async read(_req: Request, res: Response): Promise<void> {
    res.json(await this.health.read())
  }
}
