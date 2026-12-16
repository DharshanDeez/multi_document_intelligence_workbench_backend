# Backend tradeoffs and limitations

## Local SQLite

SQLite keeps setup to one file and still supports relational provenance. It is not a shared multi-instance database. Node's `node:sqlite` driver is experimental.

## Local disk

Uploaded files stay in `backend/data/uploads`. There is no object storage, signed download URL, virus scan, or retention policy.

## Groq with a local fallback

Groq writes instruction answers when a key is present. The free-tier token budget is tight, so each document is analysed from a bounded retrieved excerpt. If Groq fails, the local analyser still returns a structured result.

## No OCR

`pdf-parse` needs a text layer. Scanned PDFs fail with a clear message.

## No login

The API is a local workbench. Production would add authentication, rate limits, and audit logs.

## Request-time analysis

Analysis runs inside the HTTP request. A later production shape would move large jobs to a queue.
