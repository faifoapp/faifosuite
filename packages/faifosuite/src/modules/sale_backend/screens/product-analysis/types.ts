// The shapes of one product's sales analysis: what the read answers and what the island is given. No runtime.

/** One variant's sales in the window; revenue is null for a reader without money. */
export type ProductAnalysisRow = {
  id: string
  variant: string
  code: string
  quantity: number
  revenue: number | null
  orders: number
  lastAt: string | null
  /** The orders that sold it. */
  href: string
}

export type ProductAnalysisAnswer = {
  lang: 'vi' | 'en'
  /** Null when the page was opened without a product it can read. */
  product: { name: string } | null
  days: number
  rows: ProductAnalysisRow[]
  /** Whether the reader may see revenue (the product's money rule, P16). */
  money: boolean
  messages: Record<string, string>
}

export type { ScreenProps as ProductAnalysisProps } from '../../../../ui/client/screen-island.tsx'
