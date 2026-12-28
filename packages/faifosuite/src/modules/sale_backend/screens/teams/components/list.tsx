import { catalogList, nameCell } from '../../shared/catalog-list.tsx'
import { teamAddress } from '../query.ts'
import type { TeamRow } from '../types.ts'

const list = catalogList<TeamRow>({
  marker: 'sale-team',
  address: teamAddress,
  facet: { name: 'status', choices: ['active', 'archived', 'all'], label: (choice) => choice },
  columns: [
    { key: 'name', sort: null, cell: nameCell },
    { key: 'leaderName' },
    { key: 'memberCount', kind: 'number', align: 'end' },
    { key: 'monthlyTarget', sort: 'target', kind: 'currency', align: 'end' },
  ],
})
export const teamControls = list.controls
export const teamResults = list.results
export const teamFooter = list.footer
