import {
  ActionGroup,
  Badge,
  Button,
  CardGrid,
  DataTable,
  LinkButton,
  Metric,
  Notice,
  Stack,
} from 'faifo-design'
import { iconCheck, iconPlus, iconUndo2, iconX } from 'faifo-design/icons'
import { RecordDialogTrigger } from '../../../../../ui/client/record-form.tsx'
import { PaymentReferenceCell } from '../../../../../ui/payment-dialogs.tsx'
import { SCOPE_KEYS } from '../../../../../ui/scope.ts'
import type { Context } from '../shared.tsx'
import {
  canCollectPayment,
  canRequestRefund,
  label,
  methodLabel,
  orderPendingMinor,
} from './payment-dialogs.tsx'
import { paymentDay, paymentMoney } from '../../order-payments/display.ts'
import { orderPaymentProofHref } from '../../order-payments/paths.ts'
import type { PaymentRow } from '../../order-payments/types.ts'

const trigger = (
  c: Context,
  dialog: string,
  text: string,
  icon: Parameters<typeof Button>[0]['icon'],
  primary = false,
  id?: string,
) => (
  <RecordDialogTrigger dialog={dialog} id={id}>
    <Button
      label={label(c, text)}
      icon={icon}
      variant={primary ? 'primary' : 'secondary'}
      disabled={c.busy}
      size={id ? 'compact' : undefined}
    />
  </RecordDialogTrigger>
)

export function paymentActions(c: Context) {
  return [
    canCollectPayment(c) ? trigger(c, 'collectPayment', 'collect', iconPlus, true) : null,
    canRequestRefund(c) ? trigger(c, 'requestRefund', 'refund', iconUndo2) : null,
  ]
}

const tone = {
  requested: 'warning',
  recorded: 'info',
  reconciled: 'positive',
  cancelled: 'danger',
  legacy: 'neutral',
} as const

function scopeQueryOf(c: Context): URLSearchParams {
  const url = new URL(c.href(c.tab), 'http://ket.local')
  const query = new URLSearchParams()
  for (const key of SCOPE_KEYS) {
    for (const value of url.searchParams.getAll(key)) query.append(key, value)
  }
  return query
}

function referenceCell(c: Context, row: PaymentRow) {
  const proof = row.proof
  return (
    <PaymentReferenceCell
      reference={row.reference}
      proof={
        proof
          ? {
              href: orderPaymentProofHref(row.id, scopeQueryOf(c)),
              label: proof.mimetype.startsWith('image/')
                ? label(c, 'openProof')
                : proof.name || label(c, 'openProof'),
              alt: proof.name,
              isImage: proof.mimetype.startsWith('image/'),
              lightbox: true,
              closeLabel: label(c, 'closePhoto'),
            }
          : null
      }
    />
  )
}

function rowActions(c: Context, row: PaymentRow) {
  const pending = row.state === 'requested'
  return (
    <ActionGroup
      actions={[
        pending && !row.own && c.data.permissions.approveOrderRefund
          ? trigger(c, 'approveRefund', 'approve', iconCheck, true, row.id)
          : null,
        (pending || row.state === 'recorded') && row.own && c.data.permissions.cancelOrderPayment
          ? trigger(c, 'cancelPayment', 'cancel', iconX, false, row.id)
          : null,
      ]}
    />
  )
}

export function paymentsTab(c: Context) {
  if (c.data.orderPaymentsError)
    return (
      <Notice
        tone="warning"
        title={label(c, 'unavailable')}
        message=""
        actions={<LinkButton href={c.href(c.tab)} label={label(c, 'retry')} />}
      />
    )
  const payments = c.data.orderPayments
  if (!payments) return null
  const money = (amount: unknown) => paymentMoney(c.data.lang, amount, payments.currency)
  const pendingMinor = orderPendingMinor(payments)
  const metrics = [
    { key: 'total', value: payments.total },
    { key: 'received', value: payments.received },
    ...(pendingMinor > 0n ? [{ key: 'pendingConfirmation', value: payments.pending }] : []),
    { key: 'applied', value: payments.applied },
    { key: 'unapplied', value: payments.unapplied },
  ]
  return (
    <Stack
      items={[
        pendingMinor > 0n ? (
          <Notice
            tone="info"
            title={`${label(c, 'pendingConfirmation')}: ${money(payments.pending)}`}
            message={label(c, 'afterFullWithPending', { amount: money(payments.pending) })}
            announcement="off"
          />
        ) : null,
        <CardGrid
          items={metrics}
          id={(item) => item.key}
          card={(item) => <Metric label={label(c, item.key)} value={money(item.value)} />}
        />,
        <DataTable
          title={label(c, 'rows')}
          rows={payments.items}
          id={(row) => row.id}
          responsive="stack"
          emptyTitle={label(c, 'empty')}
          emptyMessage={label(c, 'emptyHint')}
          columns={[
            { key: 'id', label: label(c, 'id'), kind: 'identifier', cell: (row) => row.name },
            {
              key: 'kind',
              label: label(c, 'kind'),
              cell: (row) => (
                <ActionGroup
                  actions={[
                    label(c, row.kind),
                    row.state === 'requested' ? (
                      <Badge label={label(c, 'pending')} tone="warning" size="small" />
                    ) : null,
                  ]}
                />
              ),
            },
            { key: 'method', label: label(c, 'method'), cell: (row) => methodLabel(c, row.method) },
            {
              key: 'amount',
              label: label(c, 'amount'),
              kind: 'currency',
              align: 'end',
              cell: (row) => money(row.amount),
            },
            {
              key: 'date',
              label: label(c, 'date'),
              kind: 'date',
              cell: (row) => paymentDay(c.data.lang, row.date),
            },
            { key: 'actor', label: label(c, 'actor'), cell: (row) => row.actor ?? '—' },
            { key: 'reference', label: label(c, 'reference'), cell: (row) => referenceCell(c, row) },
            {
              key: 'state',
              label: label(c, 'status'),
              kind: 'status',
              cell: (row) => (
                <Stack
                  items={[
                    <Badge label={label(c, row.state)} tone={tone[row.state]} />,
                    row.cancelReason ? `${label(c, 'reason')} · ${row.cancelReason}` : null,
                  ]}
                />
              ),
            },
            {
              key: 'actions',
              label: label(c, 'actions'),
              kind: 'actions',
              cell: (row) => rowActions(c, row),
            },
          ]}
        />,
      ]}
    />
  )
}
