import { analyserFactory, type AiProvider } from './Analyser.js'
import type { AnalysisResult, DocumentAnalysis, DocumentAnalyserInput } from './types.js'

export type { AiProvider }

export function resolveAiProvider(): AiProvider {
  return analyserFactory.resolveId()
}

export async function analyzeOneDocument(
  input: DocumentAnalyserInput,
): Promise<DocumentAnalysis> {
  return analyserFactory.create().analyseDocument(input)
}

export async function writeInstructionSummary(input: {
  prompt: string
  analyses: DocumentAnalysis[]
  excerpts: Array<{ documentName: string; text: string }>
  compared: Pick<
    AnalysisResult,
    'summary' | 'comparisonTable' | 'discrepancies' | 'missingInformation' | 'keyValues'
  >
}): Promise<string> {
  return analyserFactory.create().writeSummary(input)
}
