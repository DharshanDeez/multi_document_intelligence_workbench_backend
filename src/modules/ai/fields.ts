export const TRACKED_FIELDS = [
  'company name',
  'registered address',
  'licence number',
  'annual revenue',
  'application date',
  'issue date',
  'expiry date',
  'reporting date',
  'contact name',
] as const

export type TrackedField = (typeof TRACKED_FIELDS)[number]

const FIELD_ALIASES: Record<string, TrackedField> = {
  'company name': 'company name',
  company: 'company name',
  'registered address': 'registered address',
  address: 'registered address',
  'licence number': 'licence number',
  'license number': 'licence number',
  licence: 'licence number',
  license: 'licence number',
  'annual revenue': 'annual revenue',
  revenue: 'annual revenue',
  'application date': 'application date',
  'issue date': 'issue date',
  'expiry date': 'expiry date',
  'reporting date': 'reporting date',
  'contact name': 'contact name',
  contact: 'contact name',
}

export function canonicalField(label: string): TrackedField | null {
  return FIELD_ALIASES[label.trim().toLowerCase()] ?? null
}

export function normalizeValue(field: TrackedField, value: string): string {
  const compact = value.replace(/\s+/g, ' ').trim().toLowerCase()

  if (field === 'company name') {
    return compact.replace(/\blimited\b/g, 'ltd').replace(/[.,]/g, '')
  }

  if (field === 'registered address') {
    return compact.replace(/\bstreet\b/g, 'st').replace(/[.,]/g, '')
  }

  if (field === 'annual revenue') {
    const digits = compact.replace(/[^0-9]/g, '')
    return digits || compact
  }

  return compact.replace(/[.,]/g, '')
}

export type ExtractedFact = {
  field: string
  value: string
  quote: string
}

function remember(
  facts: ExtractedFact[],
  seen: Set<string>,
  field: string,
  value: string,
  quote: string,
): void {
  const cleanValue = value.replace(/\s+/g, ' ').trim()
  if (!cleanValue || cleanValue.length > 180) {
    return
  }
  const key = `${field.toLowerCase()}:${cleanValue.toLowerCase()}`
  if (seen.has(key)) {
    return
  }
  seen.add(key)
  facts.push({ field: field.toLowerCase(), value: cleanValue, quote: quote.trim() })
}

export function extractLabeledFacts(text: string): Array<{
  field: TrackedField
  value: string
  quote: string
}> {
  const facts: Array<{ field: TrackedField; value: string; quote: string }> = []
  const seen = new Set<string>()

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) {
      continue
    }

    const labeled = line.match(/^([A-Za-z][A-Za-z /-]{1,40})\s*[:\-]\s*(.+)$/)
    const csv = labeled ? null : line.match(/^([A-Za-z][A-Za-z /-]{1,40})\s*,\s*(.+)$/)
    const match = labeled ?? csv
    if (!match?.[1] || !match[2]) {
      continue
    }

    const field = canonicalField(match[1])
    const value = match[2].trim()
    if (!field || !value || /^revenue is not stated/i.test(value)) {
      continue
    }

    const key = `${field}:${value}`
    if (seen.has(key)) {
      continue
    }

    seen.add(key)
    facts.push({ field, value, quote: line })
  }

  return facts
}

/**
 * Pulls both labelled assignment fields and general facts from free-form text.
 * Resumes and reports rarely use `Company name:` lines, so labelled extraction
 * alone leaves the comparison empty.
 */
export function extractDocumentFacts(text: string): ExtractedFact[] {
  const facts: ExtractedFact[] = []
  const seen = new Set<string>()

  for (const fact of extractLabeledFacts(text)) {
    remember(facts, seen, fact.field, fact.value, fact.quote)
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const title = lines.find(
    (line) =>
      line.length >= 8 &&
      line.length <= 90 &&
      !/^\[(page|chunk)\s+\d+/i.test(line),
  )
  if (title) {
    remember(facts, seen, 'document title', title, title)
  }

  for (const line of lines) {
    const labeled = line.match(/^([A-Za-z][A-Za-z0-9 /&()+.-]{1,40})\s*[:\-]\s*(.+)$/)
    if (labeled?.[1] && labeled[2]) {
      remember(facts, seen, labeled[1], labeled[2], line)
    }
  }

  for (const match of text.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) {
    remember(facts, seen, 'email', match[0], match[0])
  }

  for (const match of text.matchAll(/(?:\+?\d[\d\s().-]{8,}\d)/g)) {
    remember(facts, seen, 'phone', match[0], match[0])
  }

  for (const match of text.matchAll(
    /(?:USD|EUR|GBP|INR|\$|€|£|₹)\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:USD|EUR|GBP|INR)/gi,
  )) {
    remember(facts, seen, 'amount', match[0], match[0])
  }

  return facts.slice(0, 16)
}

export function textContains(source: string, value: string): boolean {
  const haystack = source.replace(/\s+/g, ' ').toLowerCase()
  const needle = value.replace(/\s+/g, ' ').toLowerCase().trim()
  return needle.length > 1 && haystack.includes(needle)
}
