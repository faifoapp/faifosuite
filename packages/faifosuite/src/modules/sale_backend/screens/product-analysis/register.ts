import type { SaleGroup } from '../../group.ts'
import { productAnalysisIslands } from './islands.ts'
import { productAnalysisWords } from './words.ts'

/** What one product sold, a row per variant (P32). It answers at the company analysis' routes (../analysis/routes.ts). */
export const productAnalysisGroup: SaleGroup = {
  islands: productAnalysisIslands,
  messages: productAnalysisWords,
}
