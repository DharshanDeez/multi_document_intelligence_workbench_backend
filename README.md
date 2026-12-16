# Backend

Node.js + TypeScript API for the Multi-Document Intelligence Workbench.

The backend validates uploads, stores files on local disk, extracts each document on its own, and returns structured analysis JSON with source document names.

The React UI is a separate project in `../frontend`. Start this API first, then start the UI from `../frontend/README.md`.

## Requirements

- Node.js 22 or later (`node:sqlite` is used)
- npm

Check the versions:

```powershell
node -v
npm -v
```

## Installation

From the project folder, enter `backend`, then create `.env` and install:

```powershell
cd backend
copy .env.example .env
npm install
```

`copy .env.example .env` creates the local config file. Edit `backend/.env` if you need a Groq key or a different port.

## Running

Development server, from the `backend` folder:

```powershell
npm run dev
```

The API is at `http://localhost:4000`. Keep this terminal open.

Health check:

```powershell
Invoke-RestMethod http://localhost:4000/api/health
```

Or open `http://localhost:4000/api/health` in a browser.

Startup creates `data/uploads` if needed, opens SQLite, and applies [`src/infrastructure/db/schema.sql`](./src/infrastructure/db/schema.sql). There is no customer seed data.

Optional schema command:

```powershell
npm run db:migrate
```

Production-style run:

```powershell
npm run build
npm start
```

Typecheck and tests:

```powershell
npm run typecheck
npm test
```

## Configuration

All API settings live in `backend/.env`. Copy them from `.env.example`:

```env
PORT=4000
CORS_ORIGIN=http://localhost:5173
SQLITE_PATH=data/app.db
UPLOAD_DIR=data/uploads
AI_PROVIDER=auto
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
```

| Key | Role |
| --- | --- |
| `PORT` | API port. Default `4000`. |
| `CORS_ORIGIN` | Allowed browser origin. Default `http://localhost:5173`. |
| `SQLITE_PATH` | SQLite file. Default `data/app.db`. |
| `UPLOAD_DIR` | Stored uploads. Default `data/uploads`. |
| `AI_PROVIDER` | `auto`, `mock`, `groq`, or `grok`. |
| `GROQ_API_KEY` | Optional. Needed for model-written summaries. |
| `GROQ_MODEL` | Groq model name. Default `openai/gpt-oss-120b`. |

`AI_PROVIDER=auto` uses Groq when `GROQ_API_KEY` is set. Without a key, the local analyser is used.

Add a Groq key only when you want model-written summaries:

```env
AI_PROVIDER=auto
GROQ_API_KEY=your-groq-key
GROQ_MODEL=openai/gpt-oss-120b
```

Sample synthetic files are in [`sample-docs/`](./sample-docs). The database file is `data/app.db`. Uploaded files go to `data/uploads`.

## Architecture

```text
React UI
  -> backend API
      -> validate and store files
      -> extract text per document
      -> retrieve passages for the selected current files
      -> analyse each document
      -> compare documents
      -> save findings with document ids
      -> return structured JSON
```

The backend owns files, parsing, SQLite, and AI calls. The frontend only uploads, sends the prompt, and displays results.

The common workbench architecture and flows are documented in this project:

- [Architecture](./docs/architecture.md)
- [Flows](./docs/flows.md)
- [Structure](./docs/structure.md)
- [Schema](./docs/schema.md)
- [Errors](./docs/errors.md)
- [Tradeoffs and limitations](./docs/tradeoffs-and-limitations.md)

## Assumptions

- Documents are synthetic. No real customer or banking data is used.
- Text PDFs are enough for this local workbench. OCR is not included.
- Local SQLite and local disk are acceptable for a single-machine demo.
- A Groq key is optional. Without it, the local analyser still returns structured output.
- The browser and API run on localhost for this exercise.

## Completed functionality

- Multi-file upload with per-file validation
- API rejection of video, audio, images, and other unsupported types
- PDF, TXT, CSV, and MD extraction with processing logs
- Streamed disk writes and 64 KB read buffers
- PDF page batches, chunking, and current-file retrieval
- Independent document analysis, then cross-document comparison
- Summary, comparison table, discrepancies, missing information, and key values
- Source document names and quotes on findings
- Delete one file or clear history
- Automated tests for format rules, chunking, provenance, and Groq request limits

## Known limitations

- Scanned PDFs without a text layer fail. There is no OCR.
- SQLite and local disk are single-machine stores.
- Analysis runs in the request. There is no background job queue.
- Retrieval is a local hashed embedding, not a hosted vector database.
- Unrelated documents can be summarised separately, but they will not share the same labelled fields.
- There is no login, rate limit, or multi-user isolation.

## Security considerations

- Allow-list of PDF, TXT, CSV, and MD
- Extension and MIME checks
- Generated stored filenames
- Uploads kept outside the public web root
- Filesystem paths are not returned to the browser
- File size, file count, and prompt length limits
- Document text treated as untrusted content
- Secrets stay in `.env` and are not committed

There is no authentication. That is acceptable only for this local workbench.

## How this would be productionised

- Move SQLite to PostgreSQL
- Move uploads to object storage
- Add authentication, authorisation, and request rate limits
- Run extraction and analysis on a job queue
- Add OCR for scanned PDFs
- Add structured logs, request ids, and retention rules
- Keep the same document ids, extraction records, and finding provenance
- Allow the UI origin in CORS and serve the React build as static files

## AI tools and decisions

Cursor was used as the coding assistant.

Decisions made for this assignment:

- Keep frontend and backend as separate TypeScript apps
- Use local SQLite and local disk instead of Neon and Cloudinary for this local build
- Keep document boundaries from upload through findings
- Analyse each document before any cross-document comparison
- Use Groq when a key is present, with a local fallback
- Reject unsupported files on the API, with the same check in the UI
