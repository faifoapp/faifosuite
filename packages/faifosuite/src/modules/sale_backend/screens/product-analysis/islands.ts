import { defineIsland } from '@faifoapp/ketjs-view'
import { PRODUCT_ANALYSIS_ISLAND } from './paths.ts'
import type { ProductAnalysisProps } from './types.ts'
import { productAnalysisIsland } from './view.tsx'

export const productAnalysisIslands = {
  [PRODUCT_ANALYSIS_ISLAND]: defineIsland<ProductAnalysisProps>()({
    props: { key: 'text', lang: 'text', source: 'text', href: 'text', labels: 'json' },
    key: ['key'],
    client: 'sale-product-analysis.mjs',
    export: 'productAnalysisIsland',
    view: productAnalysisIsland,
  }),
}
