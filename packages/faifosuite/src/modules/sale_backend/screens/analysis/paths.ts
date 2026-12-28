// The addresses and names of the sales analysis, in one place. Isomorphic.

export const ANALYSIS_PATH = '/admin/sales/analysis'

/** The read behind this screen and one product's (../product-analysis): POST `{ href }`, answered `{ ok, value }`. */
export const ANALYSIS_READ_PATH = '/admin/sales/analysis/read'
export const ANALYSIS_ISLAND = 'sale.analysis'
export const ANALYSIS_MEASURES = ['revenue', 'orders', 'margin'] as const
export type AnalysisMeasure = (typeof ANALYSIS_MEASURES)[number]
/** The messages the island translates with: the server sends them with the answer. */
export const ANALYSIS_MESSAGE_PREFIXES = ['sale_backend.report.', 'backend.table.'] as const
