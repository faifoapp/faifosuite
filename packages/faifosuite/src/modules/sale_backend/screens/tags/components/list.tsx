import { catalogList, nameCell } from '../../shared/catalog-list.tsx'
import { tagAddress } from '../query.ts'
import type { TagRow } from '../types.ts'

const list = catalogList<TagRow>({
  marker: 'sale-tag',
  address: tagAddress,
  facet: { name: 'status', choices: ['active', 'archived', 'all'], label: (choice) => choice },
  columns: [
    { key: 'name', sort: null, cell: nameCell },
    { key: 'orderCount', sort: 'orders', kind: 'number', align: 'end' },
  ],
})
export const tagControls = list.controls
export const tagResults = list.results
export const tagFooter = list.footer
