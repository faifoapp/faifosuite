import { defineIsland } from '@faifoapp/ketjs-view'
import type { Props } from './query.ts'
import { pricelistControls, pricelistCreate, pricelistResults, pricelistFooter } from './list.tsx'
const props = { key: 'text', source: 'text', query: 'json', search: 'json', labels: 'json' } as const
const island = (name: string, view: (props: Props) => ReturnType<typeof pricelistControls>) =>
  defineIsland<Props>()({ props, key: ['key'], client: 'pricelist-list.mjs', export: name, view })
export const pricelistIslands = {
  'pricing.list-create': island('pricelistCreate', pricelistCreate),
  'pricing.list-controls': island('pricelistControls', pricelistControls),
  'pricing.list-results': island('pricelistResults', pricelistResults),
  'pricing.list-footer': island('pricelistFooter', pricelistFooter),
}
