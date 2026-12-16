import { extractDocumentFacts, normalizeValue, TRACKED_FIELDS } from './fields.js'
import type {
  AnalysisResult,
  ComparisonRow,
  DiscrepancyFinding,
  DocumentAnalysis,
  DocumentAnalyserInput,
  KeyValueFinding,
  MissingFinding,
  RetrievalHit,
} from './types.js'

export function analyzeDocumentIndependently(input: DocumentAnalyserInput): DocumentAnalysis {
  const text = input.chunks.map((chunk) => chunk.text).join('\n')
  const facts = extractDocumentFacts(text)

  return {
    documentId: input.documentId,
    documentName: input.documentName,
    facts,
    notes:
      facts.length === 0
        ? ['No extractable facts were found in the retrieved passages.']
        : [`Extracted ${facts.length} fact(s) from this document only.`],
  }
}

function uniqueFields(analyses: DocumentAnalysis[]): string[] {
  const fields = new Set<string>(TRACKED_FIELDS)
  for (const analysis of analyses) {
    for (const fact of analysis.facts) {
      fields.add(fact.field)
    }
  }
  return [...fields]
}

export function compareDocumentAnalyses(
  prompt: string,
  analyses: DocumentAnalysis[],
): Pick<
  AnalysisResult,
  'summary' | 'comparisonTable' | 'discrepancies' | 'missingInformation' | 'keyValues'
> {
  const keyValues: KeyValueFinding[] = analyses.flatMap((analysis) =>
    analysis.facts.map((fact) => ({
      field: fact.field,
      value: fact.value,
      kind: 'fact' as const,
      source: {
        documentId: analysis.documentId,
        documentName: analysis.documentName,
        quote: fact.quote,
      },
    })),
  )

  const comparisonTable: ComparisonRow[] = []
  const discrepancies: DiscrepancyFinding[] = []
  const missingInformation: MissingFinding[] = []

  for (const field of uniqueFields(analyses)) {
    const values = analyses.map((analysis) => {
      const fact = analysis.facts.find((item) => item.field === field)
      return {
        documentId: analysis.documentId,
        documentName: analysis.documentName,
        value: fact?.value ?? null,
        quote: fact?.quote ?? null,
      }
    })

    const present = values.filter((item) => item.value)
    if (present.length === 0) {
      continue
    }
    const tracked = TRACKED_FIELDS.includes(field as (typeof TRACKED_FIELDS)[number])
    const helperField = ['document title', 'amount', 'phone', 'email', 'date', 'notes'].includes(field)
    if (helperField || (!tracked && present.length < 2)) {
      continue
    }

    const normalized = present.map((item) =>
      normalizeValue(field as (typeof TRACKED_FIELDS)[number], item.value ?? ''),
    )
    const uniqueNormalized = new Set(normalized)
    const original = new Set(present.map((item) => item.value))
    const missingDocs = values.filter((item) => !item.value)

    let status: ComparisonRow['status'] = 'match'
    if (present.length < analyses.length) {
      status = uniqueNormalized.size > 1 ? 'mismatch' : 'partial'
    } else if (uniqueNormalized.size > 1) {
      status = 'mismatch'
    } else if (original.size > 1) {
      status = 'partial'
    }

    comparisonTable.push({
      field,
      values,
      status,
      kind: 'interpretation',
    })

    if (status === 'mismatch') {
      discrepancies.push({
        field,
        detail: `${field} does not agree across the compared documents.`,
        kind: 'interpretation',
        sources: present.map((item) => ({
          documentId: item.documentId,
          documentName: item.documentName,
          quote: item.quote,
        })),
      })
    } else if (status === 'partial' && original.size > 1) {
      discrepancies.push({
        field,
        detail: `${field} uses different wording, even after normalisation.`,
        kind: 'interpretation',
        sources: present.map((item) => ({
          documentId: item.documentId,
          documentName: item.documentName,
          quote: item.quote,
        })),
      })
    }

    if (tracked && missingDocs.length > 0 && present.length > 0) {
      missingInformation.push({
        field,
        detail: `${field} is present in some files and missing from others.`,
        kind: 'interpretation',
        sources: missingDocs.map((item) => ({
          documentId: item.documentId,
          documentName: item.documentName,
          quote: null,
        })),
      })
    }
  }

  const summary = buildInstructionSummary(prompt, analyses, {
    comparisonTable,
    discrepancies,
    missingInformation,
    keyValues,
  })

  return {
    summary,
    comparisonTable,
    discrepancies,
    missingInformation,
    keyValues,
  }
}

function instructionFocus(prompt: string) {
  const text = prompt.toLowerCase()
  return {
    compare: /compar/.test(text),
    mismatch: /inconsist|discrep|mismatch|differ|highlight/.test(text),
    missing: /missing/.test(text),
    facts: /extract|fact|date|obligation|key value|key facts/.test(text),
    finance: /financ|revenue/.test(text),
  }
}

function sourceList(names: string[]): string {
  return [...new Set(names)].join(', ')
}

function buildInstructionSummary(
  prompt: string,
  analyses: DocumentAnalysis[],
  result: {
    comparisonTable: ComparisonRow[]
    discrepancies: DiscrepancyFinding[]
    missingInformation: MissingFinding[]
    keyValues: KeyValueFinding[]
  },
): string {
  const focus = instructionFocus(prompt)
  const names = analyses.map((analysis) => analysis.documentName)
  const parts = [
    `You asked: ${prompt}`,
    `The workbench read ${analyses.length} document(s) separately: ${names.join(', ')}.`,
  ]

  if (focus.finance || focus.compare || (!focus.mismatch && !focus.missing && !focus.facts)) {
    const revenue = result.comparisonTable.find((row) => row.field === 'annual revenue')
    if (revenue) {
      const values = revenue.values
        .map((item) => `${item.documentName}: ${item.value ?? 'missing'}`)
        .join('; ')
      parts.push(`Revenue comparison: ${values}. Status: ${revenue.status}.`)
    }
  }

  if (focus.mismatch || focus.compare || (!focus.facts && !focus.missing)) {
    if (result.discrepancies.length === 0) {
      parts.push('No discrepancies were found for the compared fields.')
    } else {
      parts.push(
        `Discrepancies: ${result.discrepancies
          .map(
            (item) =>
              `${item.detail} Sources: ${sourceList(item.sources.map((source) => source.documentName))}.`,
          )
          .join(' ')}`,
      )
    }
  }

  if (focus.missing || focus.compare || focus.facts) {
    if (result.missingInformation.length === 0) {
      parts.push('No missing labelled fields were found across the files.')
    } else {
      parts.push(
        `Missing information: ${result.missingInformation
          .map(
            (item) =>
              `${item.detail} Missing from: ${sourceList(item.sources.map((source) => source.documentName))}.`,
          )
          .join(' ')}`,
      )
    }
  }

  if (focus.facts || focus.compare) {
    const facts = result.keyValues
      .slice(0, 12)
      .map((item) => `${item.field} = ${item.value} (${item.source.documentName})`)
      .join('; ')
    if (facts) {
      parts.push(`Key facts: ${facts}.`)
    } else {
      parts.push('No labelled comparison fields were found, so each file is summarised from its own extracted facts.')
    }
  }

  return parts.join(' ')
}

export function buildCopyText(result: Omit<AnalysisResult, 'copyText'>): string {
  const lines = [
    'Multi-Document Intelligence result',
    `Instruction: ${result.prompt}`,
    `Provider: ${result.provider}`,
    '',
    'Summary',
    result.summary,
    '',
    'Comparison table',
    ...result.comparisonTable.map((row) => {
      const values = row.values
        .map((item) => `${item.documentName}: ${item.value ?? 'missing'}`)
        .join(' | ')
      return `- ${row.field} [${row.status}] ${values}`
    }),
    '',
    'Discrepancies',
    ...(result.discrepancies.length > 0
      ? result.discrepancies.map(
          (item) =>
            `- ${item.detail} Sources: ${item.sources.map((source) => source.documentName).join(', ')}`,
        )
      : ['- None']),
    '',
    'Missing information',
    ...(result.missingInformation.length > 0
      ? result.missingInformation.map(
          (item) =>
            `- ${item.detail} Missing from: ${item.sources.map((source) => source.documentName).join(', ')}`,
        )
      : ['- None']),
    '',
    'Key values',
    ...result.keyValues.map(
      (item) => `- ${item.field}: ${item.value} (${item.source.documentName})`,
    ),
  ]

  return lines.join('\n')
}

export function retrievalSummary(
  documents: Array<{ id: string; originalName: string }>,
  retrieved: Array<{ documentId: string; chunks: Array<{ chunkIndex: number }> }>,
): RetrievalHit[] {
  return retrieved.map((item) => ({
    documentId: item.documentId,
    documentName:
      documents.find((document) => document.id === item.documentId)?.originalName ?? item.documentId,
    chunkIndexes: item.chunks.map((chunk) => chunk.chunkIndex),
  }))
}
