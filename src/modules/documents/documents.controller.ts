import type { Request, Response } from 'express'
import { documentService, type DocumentService } from './documents.service.js'

/** HTTP adapter for document history, upload, and deletion. */
export class DocumentController {
  constructor(private readonly documents: DocumentService = documentService) {}

  list(_req: Request, res: Response): void {
    res.json({ documents: this.documents.listPublicDocuments() })
  }

  async clear(_req: Request, res: Response): Promise<void> {
    await this.documents.clearDocumentHistory()
    res.json({ documents: [], cleared: true })
  }

  async remove(req: Request, res: Response): Promise<void> {
    await this.documents.deleteDocument(String(req.params.id ?? ''))
    res.json({ documents: this.documents.listPublicDocuments() })
  }

  async upload(req: Request, res: Response): Promise<void> {
    const files = Array.isArray(req.files) ? req.files : []
    const result = await this.documents.uploadDocuments(files)

    res.status(result.rejected.length > 0 ? 207 : 201).json({
      documents: result.documents.map((document) => this.documents.publicDocument(document)),
      rejected: result.rejected,
      summary: {
        accepted: result.documents.length,
        rejected: result.rejected.length,
      },
    })
  }
}

export const documentController = new DocumentController()
