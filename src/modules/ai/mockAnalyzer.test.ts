import { describe, expect, it } from 'vitest'
import { analyzeDocumentIndependently, compareDocumentAnalyses } from './mockAnalyzer.js'
import { retrieveCurrentDocumentChunks } from '../retrieval/retrieve.js'
import { embedText } from '../retrieval/vectors.js'

describe('independent analysis and provenance', () => {
  it('keeps facts attached to the document that contained them', () => {
    const analysis = analyzeDocumentIndependently({
      documentId: 'doc-a',
      documentName: 'application.txt',
      prompt: 'Extract key facts',
      chunks: [
        {
          chunkIndex: 0,
          pageStart: null,
          text: 'Company name: Northwind Logistics Ltd\nRegistered address: 18 Harbour Street, Cork',
        },
      ],
    })

    expect(analysis.documentId).toBe('doc-a')
    expect(analysis.facts.some((fact) => fact.field === 'company name')).toBe(true)
    expect(analysis.facts.every((fact) => fact.quote.includes(fact.value) || fact.quote.length > 0)).toBe(
      true,
    )
  })

  it('reports a revenue discrepancy only after each document is analysed on its own', () => {
    const application = analyzeDocumentIndependently({
      documentId: 'doc-a',
      documentName: 'application.txt',
      prompt: 'Highlight discrepancies',
      chunks: [{ chunkIndex: 0, pageStart: null, text: 'Annual revenue: EUR 2,400,000' }],
    })
    const financials = analyzeDocumentIndependently({
      documentId: 'doc-b',
      documentName: 'financials.pdf',
      prompt: 'Highlight discrepancies',
      chunks: [{ chunkIndex: 0, pageStart: 1, text: 'Annual revenue: EUR 2,150,000' }],
    })

    const compared = compareDocumentAnalyses('Highlight discrepancies', [application, financials])
    expect(compared.discrepancies.some((item) => item.field === 'annual revenue')).toBe(true)
    expect(compared.keyValues.every((item) => item.source.documentId)).toBe(true)
    expect(compared.summary).toContain('You asked: Highlight discrepancies')
    expect(compared.summary.toLowerCase()).toContain('revenue')
  })

  it('extracts general facts from free-form text that has no labelled company fields', () => {
    const analysis = analyzeDocumentIndependently({
      documentId: 'doc-c',
      documentName: 'resume.pdf',
      prompt: 'Extract key facts',
      chunks: [
        {
          chunkIndex: 0,
          pageStart: 1,
          text: 'Lead Full-Stack Engineer\nEmail: engineer@example.com\nHourly rate: USD 80',
        },
      ],
    })

    expect(analysis.facts.length).toBeGreaterThan(0)
    expect(analysis.facts.some((fact) => fact.field === 'email')).toBe(true)
    expect(analysis.facts.some((fact) => fact.value.includes('USD 80') || fact.field === 'hourly rate')).toBe(
      true,
    )
  })

  it('retrieves chunks only from the documents in the current analysis set', () => {
    const retrieved = retrieveCurrentDocumentChunks('licence revenue', [
      {
        id: 'c1',
        documentId: 'current-a',
        chunkIndex: 0,
        pageStart: null,
        pageEnd: null,
        text: 'Licence number: IE-44821',
        vector: embedText('Licence number: IE-44821'),
      },
      {
        id: 'c2',
        documentId: 'current-a',
        chunkIndex: 1,
        pageStart: null,
        pageEnd: null,
        text: 'Unrelated filler about weather.',
        vector: embedText('Unrelated filler about weather.'),
      },
    ])

    expect(retrieved).toHaveLength(1)
    expect(retrieved[0]?.documentId).toBe('current-a')
    expect(retrieved.every((item) => item.documentId === 'current-a')).toBe(true)
  })
})
