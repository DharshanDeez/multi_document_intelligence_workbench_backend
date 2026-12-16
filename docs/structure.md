# Backend structure

```text
backend/
  .env.example
  README.md
  docs/
  data/
    app.db
    uploads/
  sample-docs/
  src/
    index.ts                      process entry, migrate, listen
    app.ts                        Express factory, 404, error handler
    container.ts                  composition root
    config/env.ts                 environment
    shared/
      limits.ts                   upload, prompt, retrieval limits
      http/                       AppError, async handler, error handler
    infrastructure/
      db/                         SQLite client, schema, migration
      storage/                    LocalFileStore and stream reads
      logging/                    DocumentProcessLogger
    modules/
      health/                     health routes, controller, service
      documents/                  routes, controller, service, repository, validator
        extraction/               PdfExtractor, TextExtractor, ExtractionService
      analysis/                   routes, controller, service, repository
      retrieval/                  chunk vectors and RetrievalService
      ai/                         analyser strategies, Groq, Grok, mock
```

## Responsibilities

| Area | Role |
| --- | --- |
| `app.ts` | Wires CORS, JSON parsing, module routers, unknown-route handling |
| `container.ts` | Builds repositories, stores, services, and controllers |
| `routes` | HTTP paths and multer upload setup |
| `controller` | Request/response mapping |
| `service` | Use-case flow and edge-case checks |
| `repository` | SQL reads and writes |
| `DocumentValidator` | Extension, MIME, size, empty, video, audio, image checks |
| `ExtractionService` | Chooses PDF or text extraction for one file |
| `RetrievalService` | Prompt-ranked chunks scoped to selected documents |
| `AnalyserFactory` | Chooses mock, Groq, or Grok |
| `LocalFileStore` | Upload folder access and path checks |

## Edge cases handled here

- Missing upload, too many files, unexpected multer field
- Invalid JSON body
- Unknown API path
- Invalid document or analysis id
- Duplicate selected document ids
- Unreadable PDF, binary text, empty extract
- Groq or analyser failure marked on the analysis run

## Scripts

```powershell
npm run dev
npm test
npm run typecheck
npm run db:migrate
```
