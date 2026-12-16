# Architecture

This is the common workbench architecture. The same system design is documented in `frontend/docs/architecture.md`.

## Purpose

The workbench lets a person upload several documents, give one analysis instruction, and receive structured findings. Every finding stays attached to a source document.

The design follows four rules:

- Keep frontend and backend separate.
- Keep files, extracted text, and findings on document boundaries.
- Store facts and interpretation as different kinds of output.
- Keep the UI as a client of the API.

## Context

```mermaid
flowchart LR
  User[User]
  UI[React frontend]
  API[Node.js API]
  SQLite[(SQLite)]
  Files[Local upload folder]
  Parser[PDF / text extractors]
  AI[Groq or local analyser]

  User --> UI
  UI --> API
  API --> SQLite
  API --> Files
  API --> Parser
  API --> AI
```

The browser never talks to SQLite, the file system, or the model. The backend owns persistence, parsing, and AI calls.

## Runtime

| Process | Role | Default address |
| --- | --- | --- |
| Vite React app | Upload, instruction, history, results | `http://localhost:5173` |
| Express API | Health, documents, analysis | `http://localhost:4000` |

The frontend reads `VITE_API_BASE_URL` from its `.env`. When it is set to `http://localhost:4000`, the browser calls that origin directly. When it is empty, Vite proxies `/api` to the backend.

| Resource | Location | Owner |
| --- | --- | --- |
| SQLite database | `backend/data/app.db` | Backend |
| Uploaded files | `backend/data/uploads` | Backend |
| Backend config | `backend/.env` | Backend |
| Frontend config | `frontend/.env` | Frontend |

## Logical architecture

```mermaid
flowchart TB
  subgraph Presentation
    WorkbenchUI[Workbench UI]
  end

  subgraph Application
    UploadAPI[Upload API]
    AnalysisAPI[Analysis API]
    Validation[File and prompt validation]
  end

  subgraph Processing
    FormatRouter[Format router]
    PdfExtractor[PDF extractor]
    TextExtractor[Text / CSV extractor]
    PerDocAnalyser[Per-document analyser]
    CrossDocAnalyser[Cross-document comparer]
    ResultAssembler[Structured result assembler]
  end

  subgraph Data
    FileStore[Local file store]
    DB[(SQLite)]
  end

  WorkbenchUI --> UploadAPI
  WorkbenchUI --> AnalysisAPI
  UploadAPI --> Validation
  Validation --> FileStore
  Validation --> FormatRouter
  FormatRouter --> PdfExtractor
  FormatRouter --> TextExtractor
  PdfExtractor --> DB
  TextExtractor --> DB
  AnalysisAPI --> PerDocAnalyser
  PerDocAnalyser --> CrossDocAnalyser
  CrossDocAnalyser --> ResultAssembler
  ResultAssembler --> DB
  ResultAssembler --> WorkbenchUI
```

## Document boundary

Each file keeps its own id from upload through findings.

1. Store the original file under a generated name.
2. Extract text for that file only.
3. Chunk that file only.
4. Retrieve passages only from the selected current document ids.
5. Analyse each document independently.
6. Compare the per-document results.
7. Write findings with `document_id` and a source quote when one exists.

The pipeline does not concatenate every file into one unstructured prompt.

## Analysis

If `GROQ_API_KEY` is set and `AI_PROVIDER` is `auto` or `groq`, Groq analyses each document from that file's retrieved passages. A second Groq call writes the instruction summary from the per-document facts and short excerpts.

If no Groq key is present, the local analyser extracts facts from the file text and builds the comparison.

Facts are values found in the file. Interpretations are comparison judgements such as mismatch or missing field.

## Limits

| Limit | Value |
| --- | --- |
| Files per request | 10 |
| File size | 50 MB |
| PDF pages | 200 |
| Prompt length | 3–2000 characters |
| Retrieved chunks per document | 6 |
| Analysis text per document | 12,000 characters |
| Allowed types | PDF, TXT, CSV, MD |

## Output contract

`POST /api/analyses` returns:

- `summary`
- `comparisonTable`
- `discrepancies`
- `missingInformation`
- `keyValues`
- `documents`
- `retrieval`
- `copyText`

Each finding includes the source document name. The UI copies `copyText`.

## Backend role in this architecture

The backend is the trust boundary.

```mermaid
flowchart TB
  HTTP[Express routes and controllers]
  Services[Document and analysis services]
  Domain[Validators, extractors, retrieval, AI providers]
  Infra[SQLite, local disk, process logs]

  HTTP --> Services
  Services --> Domain
  Domain --> Infra
```

- `createApp()` builds the Express app without binding a port.
- `AppContainer` wires repositories, stores, services, and controllers.
- Controllers translate HTTP into service calls.
- Services own upload, extraction, deletion, and analysis.
- Repositories own SQL.
- AI providers sit behind one analyser interface.

## Security boundary

- Accept only PDF, TXT, CSV, and MD.
- Check extension and MIME type.
- Store files under generated names inside the upload folder.
- Do not return raw filesystem paths to the browser.
- Limit prompt length.
- Treat unreadable files as per-document failures.
- Keep secrets in `.env`.

There is no authentication. That is acceptable only for this local workbench.
