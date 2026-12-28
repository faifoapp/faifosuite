// The shapes of the company's sales analysis: what the read answers and what the island is given. No runtime.

import type { AnalysisMeasure } from './paths.ts'

/** What sales can be grouped by (D19); the server names the kinds so the island needs no domain code. */
export type AnalysisGroupKind = 'month' | 'user' | 'team' | 'partner' | 'product'

export type AnalysisGroupRow = {
  key: string
  label: string
  revenue: string
  orders: number
  margin?: string | null
  /** The orders this group counts. */
  href: string
}

/** `sale.analyzeSales`, with each group's profit when the reader may see costs. */
export type SalesAnalysis = {
  period: string
  previous: string
  groupBy: AnalysisGroupKind
  currency: string
  totals: { revenue: string; orders: number }
  previousTotals: { revenue: string; orders: number }
  groups: AnalysisGroupRow[]
  margin: { margin: string; unknownLines: number; previous: string } | null
}

export type AnalysisAnswer = {
  lang: 'vi' | 'en'
  analysis: SalesAnalysis
  measure: AnalysisMeasure
  /** The periods offered: each year offered with its quarters, newest first. */
  periods: string[]
  groupKinds: AnalysisGroupKind[]
  /** Where the choices apply, with the query values they carry along (the company scope). */
  choices: { action: string; hidden: Record<string, string[]> }
  messages: Record<string, string>
}

export type { ScreenProps as AnalysisProps } from '../../../../ui/client/screen-island.tsx'
