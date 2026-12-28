import { defineIsland } from '@faifoapp/ketjs-view'
import { importIslands } from './import-islands.ts'
import { salesScreenIsland } from './sales/screens.ts'
import type { SalesPageProps } from './sales/shared/types.ts'

export const islands = {
  ...importIslands,
  // A CRM sales screen, drawn whole from the model its route read.
  'crm.sales-screen': defineIsland<SalesPageProps>()({
    props: {
      screen: 'text',
      query: 'text',
      lang: 'text',
      key: 'text',
      model: 'json',
      labels: 'json',
      list: 'json?',
    },
    client: 'crm-sales-screen.mjs',
    export: 'salesScreen',
    view: salesScreenIsland,
  }),
}
