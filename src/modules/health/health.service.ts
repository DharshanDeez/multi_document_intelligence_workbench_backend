import { pingDatabase } from '../../infrastructure/db/client.js'
import { localFileStore, type LocalFileStore } from '../../infrastructure/storage/LocalFileStore.js'
import { analyserFactory, type AnalyserFactory } from '../ai/Analyser.js'

/** Collects dependency status for the UI health badge. */
export class HealthService {
  constructor(
    private readonly files: LocalFileStore = localFileStore,
    private readonly analysers: AnalyserFactory = analyserFactory,
  ) {}

  async read() {
    const [database, storage] = await Promise.all([
      Promise.resolve(pingDatabase()),
      this.files.ping(),
    ])

    return {
      status: database === 'error' || storage === 'error' ? 'degraded' : 'ok',
      services: {
        database,
        storage,
        pdfParser: 'ready',
        ai: this.analysers.resolveId(),
      },
    }
  }
}
