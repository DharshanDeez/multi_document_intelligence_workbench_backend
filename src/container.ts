import { AnalysisController } from './modules/analysis/analysis.controller.js'
import { AnalysisRepository } from './modules/analysis/analysis.repository.js'
import { AnalysisService } from './modules/analysis/analysis.service.js'
import { DocumentController } from './modules/documents/documents.controller.js'
import { DocumentRepository } from './modules/documents/documents.repository.js'
import { DocumentService } from './modules/documents/documents.service.js'
import { DocumentValidator } from './modules/documents/documents.validator.js'
import { ExtractionService } from './modules/documents/extraction/ExtractionService.js'
import { HealthController } from './modules/health/health.controller.js'
import { HealthService } from './modules/health/health.service.js'
import { RetrievalRepository } from './modules/retrieval/repository.js'
import { RetrievalService } from './modules/retrieval/RetrievalService.js'
import { LocalFileStore } from './infrastructure/storage/LocalFileStore.js'
import { analyserFactory } from './modules/ai/Analyser.js'

/** Composition root. Controllers receive services; services receive repositories and stores. */
export class AppContainer {
  readonly files = new LocalFileStore()
  readonly documents = new DocumentRepository()
  readonly analyses = new AnalysisRepository()
  readonly chunks = new RetrievalRepository()
  readonly validator = new DocumentValidator()
  readonly extraction = new ExtractionService()
  readonly retrieval = new RetrievalService()
  readonly documentService = new DocumentService(
    this.validator,
    this.documents,
    this.files,
    this.extraction,
    this.chunks,
  )
  readonly analysisService = new AnalysisService(
    this.documents,
    this.analyses,
    this.chunks,
    this.retrieval,
    analyserFactory,
  )
  readonly healthService = new HealthService(this.files, analyserFactory)
  readonly documentController = new DocumentController(this.documentService)
  readonly analysisController = new AnalysisController(this.analysisService)
  readonly healthController = new HealthController(this.healthService)
}

export const container = new AppContainer()
