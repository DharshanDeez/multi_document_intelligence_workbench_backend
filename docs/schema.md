# Database schema

The schema is applied from [`../src/infrastructure/db/schema.sql`](../src/infrastructure/db/schema.sql) on startup and by `npm run db:migrate`.

SQLite file: `backend/data/app.db`.

There is no seed of customer data. Sample synthetic files live in [`../sample-docs`](../sample-docs).

## Tables

| Table | Purpose |
| --- | --- |
| `documents` | File identity, original name, stored name and path, MIME type, size, status, error |
| `document_extractions` | Extracted text, page count, character count, chunk count |
| `document_chunks` | Per-document chunks with optional page range |
| `chunk_vectors` | Local hashed embedding for one chunk |
| `processing_events` | Extraction step log shown in the UI |
| `analysis_runs` | Prompt, provider, status, result JSON, error |
| `analysis_documents` | Which documents belong to one analysis |
| `findings` | Key values, discrepancies, and missing-field notes with `fact` or `interpretation` |

## Provenance

- Extraction and chunk rows use `document_id`.
- Analysis links use `analysis_documents`.
- Findings store `document_id` and `source_quote` when a source exists.
- `findings.kind` is constrained to `fact` or `interpretation`.

## Status values

Document status: `received`, `processing`, `extracted`, `failed`.

Analysis status: `running`, `completed`, `failed`.

## Reset

The UI **Clear history** action deletes document rows, analysis rows, findings, and uploaded files. The schema itself stays in place.
