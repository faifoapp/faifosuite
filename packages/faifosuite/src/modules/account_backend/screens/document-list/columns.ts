// The columns of the document lists, for the server page and the browser's frame.
import type { Translator } from '@faifoapp/ketjs'
import type { RowListColumn } from '../../../../ui/client/row-list-island.tsx'
import { MOVE_STATES, PAYMENT_RECORD_STATES, PAYMENT_STATES } from '../../../account/vocabulary.ts'
import { optionsOf } from '../shared.tsx'

const MOVE_TONES: Record<string, 'positive' | 'neutral' | 'warning'> = { posted: 'positive' }
const PAYMENT_TONES: Record<string, 'positive' | 'neutral' | 'warning'> = {
  paid: 'positive',
  partial: 'warning',
}

/** A status column over an enumerated field, each value in the reader's words. */
export const statusColumn = (
  key: string,
  label: string,
  values: ReadonlyArray<{ value: string; label: string }>,
  tones: Record<string, 'positive' | 'neutral' | 'warning' | 'danger'>,
): RowListColumn => ({
  key,
  label,
  kind: 'status',
  format: {
    kind: 'status',
    field: key,
    tones: Object.fromEntries(
      values.map((item) => [item.value, { label: item.label, tone: tones[item.value] ?? 'neutral' }]),
    ),
  },
})

export const invoiceColumns = (_: Translator, matching: RowListColumn[] = []): RowListColumn[] => [
  {
    key: 'name',
    label: _('account_backend.field.name'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'name' },
    sortKey: 'name',
  },
  {
    key: 'partner',
    label: _('account_backend.field.partnerId'),
    priority: 'secondary',
    width: 'wide',
    format: { kind: 'text', field: 'partner' },
  },
  {
    key: 'date',
    label: _('account_backend.field.date'),
    kind: 'date',
    format: { kind: 'text', field: 'date' },
    sortKey: 'accountingDate',
  },
  { key: 'type', label: _('account_backend.field.moveType'), format: { kind: 'text', field: 'type' } },
  statusColumn('state', _('account_backend.field.state'), optionsOf(_, 'moveState', MOVE_STATES), MOVE_TONES),
  statusColumn(
    'payment',
    _('account_backend.field.paymentState'),
    optionsOf(_, 'paymentState', PAYMENT_STATES),
    PAYMENT_TONES,
  ),
  ...matching,
  {
    key: 'total',
    label: _('account_backend.field.amountTotal'),
    align: 'end',
    kind: 'currency',
    format: { kind: 'text', field: 'total' },
    sortKey: 'amountTotal',
  },
]

export const paymentColumns = (_: Translator): RowListColumn[] => [
  {
    key: 'name',
    label: _('account_backend.field.name'),
    priority: 'primary',
    width: 'wide',
    format: { kind: 'text', field: 'name' },
  },
  {
    key: 'date',
    label: _('account_backend.field.date'),
    kind: 'date',
    format: { kind: 'text', field: 'date' },
    sortKey: 'accountingDate',
  },
  { key: 'type', label: _('account_backend.field.paymentType'), format: { kind: 'text', field: 'type' } },
  {
    key: 'partner',
    label: _('account_backend.field.partnerId'),
    priority: 'secondary',
    width: 'wide',
    format: { kind: 'text', field: 'partner' },
  },
  {
    key: 'amount',
    label: _('account_backend.field.paymentAmount'),
    align: 'end',
    kind: 'currency',
    format: { kind: 'text', field: 'amount' },
    sortKey: 'amount',
  },
  statusColumn(
    'state',
    _('account_backend.field.state'),
    optionsOf(_, 'paymentStatus', PAYMENT_RECORD_STATES),
    { posted: 'positive', paid: 'positive', reversed: 'warning' },
  ),
]
