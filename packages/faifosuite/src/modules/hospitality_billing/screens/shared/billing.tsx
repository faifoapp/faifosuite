import type { Translator } from '@faifoapp/ketjs'
import { chargeName } from './charge-rule.tsx'
import type { Column } from '../../../../ui/index.ts'
import { RecordForm, badge, linkButton, stack } from '../../../../ui/index.ts'
import { randomUUID } from 'node:crypto'
import { plainDecimal } from '../../../../ui/number-format.ts'

export type BillingBlocker = {
  code:
    | 'folio_open'
    | 'folio_without_charges'
    | 'charge_rule_missing'
    | 'journal_missing'
    | 'folio_without_guest'
  params?: { types?: string[]; state?: string }
  repairHref: string
}

export type FolioBillingRow = {
  folioId: string
  /** The version of the folio the row shows; its commands are sent against it. */
  version: number
  folioCode: string
  guest: string | null
  closedAt: string | null
  folioState: string
  folioTotal: string
  chargeCount: number
  missingRules: string[]
  blockers: BillingBlocker[]
  moveId: string | null
  moveName: string | null
  amountTotal: string | null
  amountDue: string | null
  paymentState: string | null
}

const blockerLabel = (_: Translator, blocker: BillingBlocker): string => {
  if (blocker.code === 'charge_rule_missing')
    return _(`hospitality_billing.blocker.${blocker.code}`, {
      types: (blocker.params?.types ?? []).map((type) => chargeName(_, type)).join(', '),
    })
  return _(`hospitality_billing.blocker.${blocker.code}`)
}

/**
 * The screen a folio cannot be invoiced without.
 *
 * It leads with the rules that are missing rather than the ones that are set,
 * because an undeclared charge type is what stops a checkout billing, and the
 * operator reading this arrived here from that refusal.
 */

export const folioColumns = (_: Translator): Column<FolioBillingRow>[] => [
  {
    key: 'folioCode',
    label: _('hospitality_billing.col.folio'),
    cell: (row) => row.folioCode,
    priority: 'primary',
  },
  {
    key: 'state',
    label: _('hospitality_billing.col.state'),
    priority: 'primary',
    cell: (row) => {
      if (row.blockers.length)
        return stack(
          row.blockers.map((blocker) =>
            stack([
              badge(blockerLabel(_, blocker), 'danger'),
              linkButton({
                label: _('hospitality_billing.blocker.repair'),
                href: blocker.repairHref,
                variant: 'secondary',
              }),
            ]),
          ),
        )
      if (!row.moveId) return badge(_('hospitality_billing.state.unbilled'), 'neutral')
      if (row.paymentState === 'paid') return badge(_('hospitality_billing.state.paid'), 'positive')
      return badge(_('hospitality_billing.state.owing'), 'warning')
    },
  },
  { key: 'guest', label: _('hospitality_billing.col.guest'), cell: (row) => row.guest ?? '—' },
  {
    key: 'folioTotal',
    label: _('hospitality_billing.col.charges'),
    align: 'end',
    cell: (row) => row.folioTotal,
  },
  {
    key: 'moveName',
    label: _('hospitality_billing.col.invoice'),
    cell: (row) => row.moveName ?? '—',
  },
  {
    key: 'amountDue',
    label: _('hospitality_billing.col.due'),
    align: 'end',
    cell: (row) => row.amountDue ?? '—',
  },
  {
    key: 'action',
    label: '',
    cell: (row) =>
      row.moveId ? (
        <RecordForm
          action="/admin/hospitality/billing"
          method="post"
          submit={_('hospitality_billing.action.recordPayment')}
          submitVariant="secondary"
          hidden={{
            operation: 'record-payment',
            folioId: row.folioId,
            expectedVersion: String(row.version),
            requestKey: randomUUID(),
          }}
          fields={[
            {
              name: 'amount',
              label: _('hospitality_billing.field.amount'),
              type: 'decimal',
              numberLocale: 'inherit',
              value: plainDecimal(row.amountDue ?? '0'),
              required: true,
            },
          ]}
        />
      ) : row.blockers.length ? (
        '—'
      ) : (
        <RecordForm
          action="/admin/hospitality/billing"
          method="post"
          submit={_('hospitality_billing.action.invoice')}
          submitVariant="primary"
          hidden={{
            operation: 'invoice-folio',
            folioId: row.folioId,
            expectedVersion: String(row.version),
          }}
          fields={[]}
        />
      ),
  },
]
