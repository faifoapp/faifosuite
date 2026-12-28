import { DataTable } from 'faifo-design'
import { badge, type Tone } from '../../../ui/primitives.tsx'
import { RecordNavigationLink } from '../../../ui/client/record-form.tsx'

/** An order as a shift or its register lists it, already in the reader's words. */
export type PosOrderRow = {
  id: string
  href: string
  reference: string
  customer: string
  state: string
  stateLabel: string
  total: string
}

export const ORDER_TONES: Readonly<Record<string, Tone>> = {
  draft: 'warning',
  paid: 'positive',
  done: 'positive',
  cancel: 'neutral',
}
export const SESSION_TONES: Readonly<Record<string, Tone>> = {
  opening_control: 'warning',
  opened: 'positive',
  closing_control: 'warning',
  pending_approval: 'warning',
  closed: 'neutral',
}

export const PosOrdersTable = ({
  t,
  rows,
  title,
}: {
  t: (key: string) => string
  rows: readonly PosOrderRow[]
  title: string
}) => (
  <DataTable
    title={title}
    rows={rows}
    id={(row) => row.id}
    responsive="scroll"
    emptyTitle={t('pos_backend.orders.empty')}
    emptyMessage={t('pos_backend.orders.emptyHint')}
    columns={[
      {
        key: 'reference',
        label: t('pos_backend.field.receipt'),
        priority: 'primary',
        cell: (row) => <RecordNavigationLink label={row.reference} href={row.href} inline />,
      },
      { key: 'customer', label: t('pos_backend.field.customer'), cell: (row) => row.customer },
      {
        key: 'state',
        label: t('pos_backend.field.state'),
        kind: 'status',
        cell: (row) => badge(row.stateLabel, ORDER_TONES[row.state] ?? 'neutral', row.state),
      },
      {
        key: 'total',
        label: t('pos_backend.field.total'),
        align: 'end',
        kind: 'currency',
        cell: (row) => row.total,
      },
    ]}
  />
)
