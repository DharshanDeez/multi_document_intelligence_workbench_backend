# Flows

This is the common workbench flow. The same product path is documented in `frontend/docs/flows.md`.

## End-to-end product flow

```mermaid
flowchart LR
  A[Upload documents] --> B[Validate each file]
  B --> C[Store file locally]
  C --> D[Extract text per document]
  D --> E[User submits prompt]
  E --> F[Analyse each document]
  F --> G[Compare documents]
  G --> H[Save findings with provenance]
  H --> I[Show structured results]
  I --> J[Copy output]
```

## Local startup

1. Load `backend/.env`.
2. Create the upload folder if needed.
3. Open SQLite and apply `src/infrastructure/db/schema.sql`.
4. Listen on `PORT`.
5. Start the frontend after the API is up.

## Health

`GET /api/health` checks the database, upload folder, and selected AI provider. The UI only displays that payload.

## Upload and extract

```mermaid
sequenceDiagram
  participant UI as Frontend
  participant API as Documents API
  participant Disk as Local uploads
  participant DB as SQLite
  participant Parser as Extractor

  UI->>API: POST /api/documents
  API->>API: Validate each file
  alt Rejected file
    API->>Disk: Delete the stored upload
    API-->>UI: rejected[] with a readable error
  else Accepted file
    API->>Disk: Keep generated stored name
    API->>DB: Insert document row
    API->>Parser: Stream and extract this file only
    API->>DB: Save extraction, chunks, vectors, processing events
    API-->>UI: documents[]
  end
```

Accepted files continue even if another file in the same request is rejected. If every file is rejected, the API returns `400 NO_VALID_FILES`.

## Analysis

```mermaid
sequenceDiagram
  participant UI as Frontend
  participant API as Analysis API
  participant DB as SQLite
  participant Retrieve as Retrieval
  participant AI as Per-document analyser
  participant Compare as Comparer

  UI->>API: POST /api/analyses { prompt, documentIds }
  API->>DB: Create analysis run and link documents
  API->>Retrieve: Rank chunks for the selected ids only
  loop Each extracted document, smaller files first
    API->>AI: Analyse one document and the prompt
  end
  API->>Compare: Compare per-document facts
  API->>AI: Write the instruction summary
  API->>DB: Save result_json and findings
  API-->>UI: Structured JSON
```

Rules:

- Analyse documents independently first.
- Compare only after each document has its own result.
- Facts are values found in the text.
- Interpretations are judgements such as mismatch or missing field.
- Every finding names the supporting document when a source exists.

## Delete and clear

- `DELETE /api/documents/:id` removes one file, its rows, and its stored upload.
- `DELETE /api/documents` clears history, analysis rows, and the upload folder.

## Large files

PDFs are stream-read, then parsed in 10-page batches. Text files are decoded from 64 KB buffers. Retrieval keeps at most 6 chunks and 12,000 characters per document. Smaller files are analysed before larger ones.

## Error path

| Failure | Behaviour |
| --- | --- |
| Unsupported type | Reject that file with a readable message |
| Empty or oversized file | Reject that file |
| Unreadable PDF | Mark that document failed and continue with the others |
| Empty prompt | Reject the analysis request |
| Extractor crash | Record the document error and keep the API up |
| Analyser failure | Fall back to the local summary when Groq fails, or mark the analysis failed |
| Backend down | UI shows a reachability error |
