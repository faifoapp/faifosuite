import { Badge } from 'faifo-design'
import { catalogList } from '../../shared/catalog-list.tsx'
import { POLICY_SETTINGS } from '../paths.ts'
import { policyAddress } from '../query.ts'
import type { PolicyRow } from '../types.ts'

const list = catalogList<PolicyRow>({
  marker: 'sale-policy',
  address: policyAddress,
  facet: { name: 'setting', choices: ['all', ...POLICY_SETTINGS], label: (choice) => `setting.${choice}` },
  columns: [
    { key: 'defaultCode', sort: null, kind: 'identifier' },
    { key: 'name' },
    { key: 'categoryName' },
    { key: 'type', cell: (row, labels) => labels[`type.${row.type === 'goods' ? 'goods' : 'service'}`]! },
    { key: 'policy', cell: (row, labels) => labels[`policy.${row.policy}`]! },
    {
      key: 'setting',
      kind: 'status',
      cell: (row, labels) => (
        <Badge label={labels[`setting.${row.setting}`]!} tone={row.setting === 'own' ? 'info' : 'neutral'} />
      ),
    },
  ],
})
export const policyControls = list.controls
export const policyResults = list.results
export const policyFooter = list.footer
