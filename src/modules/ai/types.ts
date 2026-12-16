export type FindingKind = 'fact' | 'interpretation'

export type SourceRef = {
  documentId: string
  documentName: string
  quote: string | null
}

export type KeyValueFinding = {
  field: string
  value: string
  kind: 'fact'
  source: SourceRef
}

export type ComparisonValue = {
  documentId: string
  documentName: string
  value: string | null
  quote: string | null
}

export type ComparisonRow = {
  field: string
  values: ComparisonValue[]
  status: 'match' | 'mismatch' | 'partial' | 'missing'
  kind: 'interpretation'
}

export type DiscrepancyFinding = {
  field: string
  detail: string
  kind: 'interpretation'
  sources: SourceRef[]
}

export type MissingFinding = {
  field: string
  detail: string
  kind: 'interpretation'
  sources: SourceRef[]
}

export type DocumentFact = {
  field: string
  value: string
  quote: string
}

export type DocumentAnalysis = {
  documentId: string
  documentName: string
  facts: DocumentFact[]
  notes: string[]
}

export type RetrievalHit = {
  documentId: string
  documentName: string
  chunkIndexes: number[]
}

export type AnalysisResult = {
  id: string
  prompt: string
  provider: string
  status: 'completed' | 'failed'
  summary: string
  comparisonTable: ComparisonRow[]
  discrepancies: DiscrepancyFinding[]
  missingInformation: MissingFinding[]
  keyValues: KeyValueFinding[]
  documents: Array<{ id: string; originalName: string; status: string }>
  retrieval: RetrievalHit[]
  createdAt: string
  copyText: string
  errorMessage: string | null
}

export type AnalyserChunk = {
  chunkIndex: number
  pageStart: number | null
  text: string
}

export type DocumentAnalyserInput = {
  documentId: string
  documentName: string
  prompt: string
  chunks: AnalyserChunk[]
}
