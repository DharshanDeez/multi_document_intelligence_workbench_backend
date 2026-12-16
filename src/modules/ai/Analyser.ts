import { env } from '../../config/env.js'
import { analyzeDocumentWithGrok } from './grokAnalyzer.js'
import { analyzeDocumentWithGroq, writeSummaryWithGroq } from './groqAnalyzer.js'
import { analyzeDocumentIndependently } from './mockAnalyzer.js'
import type { AnalysisResult, DocumentAnalysis, DocumentAnalyserInput } from './types.js'

export type AiProvider = 'mock' | 'grok' | 'groq'

export type SummaryInput = {
  prompt: string
  analyses: DocumentAnalysis[]
  excerpts: Array<{ documentName: string; text: string }>
  compared: Pick<
    AnalysisResult,
    'summary' | 'comparisonTable' | 'discrepancies' | 'missingInformation' | 'keyValues'
  >
}

/** One analyser strategy. Each document is analysed independently through this contract. */
export interface DocumentAnalyser {
  readonly id: AiProvider
  analyseDocument(input: DocumentAnalyserInput): Promise<DocumentAnalysis>
  writeSummary(input: SummaryInput): Promise<string>
}

export class MockAnalyser implements DocumentAnalyser {
  readonly id = 'mock' as const

  async analyseDocument(input: DocumentAnalyserInput): Promise<DocumentAnalysis> {
    return analyzeDocumentIndependently(input)
  }

  async writeSummary(input: SummaryInput): Promise<string> {
    return input.compared.summary
  }
}

export class GroqAnalyser implements DocumentAnalyser {
  readonly id = 'groq' as const

  async analyseDocument(input: DocumentAnalyserInput): Promise<DocumentAnalysis> {
    if (!env.groqApiKey) {
      throw new Error('Groq is selected, but GROQ_API_KEY is not set.')
    }
    return analyzeDocumentWithGroq(input)
  }

  async writeSummary(input: SummaryInput): Promise<string> {
    return writeSummaryWithGroq(input)
  }
}

export class GrokAnalyser implements DocumentAnalyser {
  readonly id = 'grok' as const

  async analyseDocument(input: DocumentAnalyserInput): Promise<DocumentAnalysis> {
    if (!env.xaiApiKey) {
      throw new Error('Grok is selected, but XAI_API_KEY is not set.')
    }
    return analyzeDocumentWithGrok(input)
  }

  async writeSummary(input: SummaryInput): Promise<string> {
    return input.compared.summary
  }
}

/** Chooses mock, Groq, or Grok from environment settings. */
export class AnalyserFactory {
  resolveId(): AiProvider {
    if (env.aiProvider === 'groq') {
      return 'groq'
    }
    if (env.aiProvider === 'grok') {
      return 'grok'
    }
    if (env.aiProvider === 'auto' || env.aiProvider === 'mock') {
      if (env.groqApiKey) {
        return 'groq'
      }
      if (env.aiProvider === 'auto' && env.xaiApiKey) {
        return 'grok'
      }
    }
    return 'mock'
  }

  create(provider: AiProvider = this.resolveId()): DocumentAnalyser {
    if (provider === 'groq') {
      return new GroqAnalyser()
    }
    if (provider === 'grok') {
      return new GrokAnalyser()
    }
    return new MockAnalyser()
  }
}

export const analyserFactory = new AnalyserFactory()
