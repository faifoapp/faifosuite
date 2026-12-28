import type { Translator } from '@faifoapp/ketjs'
import { CHARGE_TYPES } from '../../../hospitality_core/types.ts'
import type { Column } from '../../../../ui/index.ts'
import { badge } from '../../../../ui/index.ts'

export type ChargeRuleRow = {
  chargeType: string
  configured: boolean
  incomeAccountId: string | null
  incomeAccountName: string | null
  taxId: string | null
  taxName: string | null
  taxAccountId: string | null
  taxExempt: boolean
}

export type ChoiceRow = { id: string; name: string }

export const chargeName = (_: Translator, type: string): string =>
  (CHARGE_TYPES as readonly string[]).includes(type) ? _(`hospitality_billing.chargeType.${type}`) : type

export const ruleColumns = (_: Translator): Column<ChargeRuleRow>[] => [
  {
    key: 'chargeType',
    label: _('hospitality_billing.chargeRules.chargeType'),
    cell: (row) => chargeName(_, row.chargeType),
  },
  {
    key: 'state',
    label: _('hospitality_billing.col.state'),
    cell: (row) =>
      row.configured
        ? badge(_('hospitality_billing.chargeRules.configured'), 'positive')
        : badge(_('hospitality_billing.chargeRules.missing'), 'danger'),
  },
  {
    key: 'incomeAccountName',
    label: _('hospitality_billing.chargeRules.incomeAccount'),
    cell: (row) => row.incomeAccountName ?? '—',
  },
  {
    key: 'taxName',
    label: _('hospitality_billing.chargeRules.tax'),
    cell: (row) => (row.taxExempt ? _('hospitality_billing.chargeRules.taxExempt') : (row.taxName ?? '—')),
  },
]
