import type { IslandController } from '@faifoapp/ketjs-view'
import { screenIsland } from '../../../../ui/client/screen-island.tsx'
import { productAnalysisBody } from './components/body.tsx'
import type { ProductAnalysisAnswer, ProductAnalysisProps } from './types.ts'

/** One product's sales island: reads a row per variant for the product in the address. */
export const productAnalysisIsland = (props: ProductAnalysisProps): IslandController =>
  screenIsland<ProductAnalysisAnswer>(props, {
    marker: 'sale-product-analysis',
    body: productAnalysisBody,
    kinds: ['sale', 'product'],
  })
