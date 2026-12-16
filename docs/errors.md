# Backend errors

Every API error uses this JSON shape:

```json
{
  "error": {
    "code": "NO_VALID_FILES",
    "message": "None of the uploaded files could be accepted.",
    "details": {
      "rejected": [
        {
          "originalName": "clip.mp4",
          "error": "Video files cannot be uploaded. Use PDF, TXT, CSV, or MD documents."
        }
      ]
    }
  }
}
```

## Status codes

| Status | When |
| --- | --- |
| 201 | Upload or analysis succeeded |
| 207 | Some uploaded files were accepted and some were rejected |
| 400 | Validation failed, no valid files, invalid prompt, or analysis failed |
| 404 | Document or analysis id was not found |
| 500 | Unexpected server error |

## File rejection messages

| Case | Message |
| --- | --- |
| Video | Video files cannot be uploaded. Use PDF, TXT, CSV, or MD documents. |
| Audio | Audio files cannot be uploaded. Use PDF, TXT, CSV, or MD documents. |
| Image | Image files cannot be uploaded. Use PDF, TXT, CSV, or MD documents. |
| Other type | Unsupported file type. Use PDF, TXT, CSV, or MD. |
| Empty file | The file is empty. |
| Over 50 MB | The file is larger than 50 MB. |
| Unreadable PDF | The PDF has no extractable text. Scanned files need OCR. |

Multer errors:

- `FILE_TOO_LARGE`
- `TOO_MANY_FILES`
- `UPLOAD_FAILED`

## Analysis errors

| Code | Meaning |
| --- | --- |
| `INVALID_ANALYSIS` | Prompt is missing or outside 3–2000 characters |
| `NO_EXTRACTED_DOCUMENTS` | No readable extracted document is available |
| `DOCUMENT_NOT_FOUND` | A selected id is not in current history |
| `ANALYSIS_FAILED` | The analyser or persistence step failed |

If Groq fails, the backend falls back to the local summary instead of leaving the request hanging with an empty body.
