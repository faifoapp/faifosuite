import type { Translator } from '@faifoapp/ketjs'
import type { Column } from '../../../../ui/page-kit.ts'
import { Notice, badge, code, formatMoney, linkButton } from '../../../../ui/page-kit.ts'
import { dateTime, workflowTone } from './common.tsx'
import { person } from '../../../../ui/primitives.tsx'
import { guestName } from './reservation.tsx'
import { chargeDescription } from '../../records/charge-description.ts'
import type { TemplateResult } from '@faifoapp/ketjs-view'

export type FolioRow = {
  id: string
  code: string
  propertyId: string
  partnerId: string
  state: string
  amountTotal: string | number
  version: number
  openedAt: string
  closedAt?: string | null
  partner?: { name?: string } | null
  stays?: FolioStayRow[]
  charges?: FolioChargeRow[]
}

export type FolioStayRow = {
  id: string
  code: string
  currentRoomId?: string | null
  checkIn: string
  checkOut: string
  state: string
}

export type FolioChargeRow = {
  serviceDate?: string | null
  adjustsChargeId?: string | null
  adjustmentReason?: string | null
  id: string
  stayId?: string | null
  description: string
  type: string
  quantity: string | number
  unitPrice: string | number
  amount: string | number
  occurredAt: string
  state: string
  voidedAt?: string | null
  voidReason?: string | null
}

export type ServiceChargeRow = {
  id: string
  folioId: string
  stayId?: string | null
  extraLineId: string
  description: string
  quantity: string | number
  unitPrice: string | number
  amount: string | number
  occurredAt: string
  serviceDate?: string | null
  state: string
  productName: string
  folio?: { code?: string } | null
  stay?: { code?: string } | null
}

export const serviceChargeColumns = (
  _: Translator,
  locale: string,
  timezone: string,
): Array<Column<ServiceChargeRow>> => [
  {
    key: 'occurredAt',
    label: _('hospitality_core.col.date'),
    cell: (row) => row.serviceDate ?? dateTime(row.occurredAt, locale, timezone),
    kind: 'date',
  },
  {
    key: 'folio',
    label: _('hospitality_core.services.col.folio'),
    cell: (row) => code(row.folio?.code ?? row.folioId),
    kind: 'identifier',
  },
  {
    key: 'service',
    label: _('hospitality_core.services.col.service'),
    cell: (row) => row.description,
    priority: 'primary',
  },
  {
    key: 'quantity',
    label: _('hospitality_core.col.quantity'),
    cell: (row) => String(row.quantity),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'amount',
    label: _('hospitality_core.col.amount'),
    cell: (row) => formatMoney(_, row.amount),
    align: 'end',
    kind: 'currency',
  },
  {
    key: 'state',
    label: _('hospitality_core.col.status'),
    cell: (row) =>
      badge(_(`hospitality_core.chargeState.${row.state}`), row.state === 'active' ? 'positive' : 'neutral'),
    kind: 'status',
  },
]

export const folioColumns = (_: Translator, locale: string, timezone: string): Array<Column<FolioRow>> => [
  {
    key: 'code',
    label: _('hospitality_core.col.code'),
    cell: (row) =>
      linkButton({
        label: row.code,
        href: `/admin/hospitality/folios/${encodeURIComponent(row.id)}?lang=${encodeURIComponent(locale)}`,
        variant: 'tertiary',
        size: 'compact',
      }),
    kind: 'identifier',
  },
  {
    key: 'guest',
    label: _('hospitality_core.col.guest'),
    cell: (row) => person(guestName(row)),
    kind: 'person',
    priority: 'primary',
  },
  {
    key: 'opened',
    label: _('hospitality_core.col.checkIn'),
    cell: (row) => dateTime(row.openedAt, locale, timezone),
    kind: 'date',
  },
  {
    key: 'stays',
    label: _('hospitality_core.col.stays'),
    cell: (row) => String(row.stays?.length ?? 0),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'amount',
    label: _('hospitality_core.col.amount'),
    cell: (row) => formatMoney(_, row.amountTotal),
    align: 'end',
    kind: 'currency',
  },
  {
    key: 'status',
    label: _('hospitality_core.col.status'),
    cell: (row) => badge(_(`hospitality_core.folioState.${row.state}`), workflowTone(row.state), row.state),
    kind: 'status',
    priority: 'primary',
  },
]

export const folioChargeColumns = (
  _: Translator,
  locale: string,
  timezone: string,
  stays: Map<string, FolioStayRow>,
): Array<Column<FolioChargeRow>> => [
  {
    key: 'occurred',
    label: _('hospitality_core.folio.charge.occurredAt'),
    cell: (row) => dateTime(row.occurredAt, locale, timezone),
    kind: 'date',
  },
  {
    key: 'description',
    label: _('hospitality_core.folio.charge.description'),
    cell: (row) => chargeDescription(_, row),
    priority: 'primary',
  },
  {
    key: 'type',
    label: _('hospitality_core.folio.charge.type'),
    cell: (row) => badge(_(`hospitality_core.charge.${row.type}`), 'info', row.type),
    kind: 'status',
  },
  {
    key: 'stay',
    label: _('hospitality_core.col.stays'),
    cell: (row) => (row.stayId ? code(stays.get(row.stayId)?.code ?? row.stayId) : '—'),
  },
  {
    key: 'quantity',
    label: _('hospitality_core.folio.charge.quantity'),
    cell: (row) => String(row.quantity),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'unit-price',
    label: _('hospitality_core.folio.charge.unitPrice'),
    cell: (row) => formatMoney(_, row.unitPrice),
    align: 'end',
    kind: 'currency',
  },
  {
    key: 'amount',
    label: _('hospitality_core.col.amount'),
    cell: (row) => formatMoney(_, row.amount),
    align: 'end',
    kind: 'currency',
  },
  {
    key: 'correction',
    label: _('hospitality_core.folio.field.voidReason'),
    cell: (row) => row.voidReason || '—',
  },
  {
    key: 'status',
    label: _('hospitality_core.col.status'),
    cell: (row) =>
      badge(
        _(`hospitality_core.chargeState.${row.state}`),
        row.state === 'active' ? 'positive' : 'neutral',
        row.state,
      ),
    kind: 'status',
  },
]

export const folioStayColumns = (
  _: Translator,
  locale: string,
  timezone: string,
): Array<Column<FolioStayRow>> => [
  {
    key: 'code',
    label: _('hospitality_core.col.code'),
    cell: (row) =>
      linkButton({
        label: row.code,
        href: `/admin/hospitality/stays/${encodeURIComponent(row.id)}?lang=${encodeURIComponent(locale)}`,
        variant: 'tertiary',
        size: 'compact',
      }),
    kind: 'identifier',
    priority: 'primary',
  },
  {
    key: 'check-in',
    label: _('hospitality_core.col.checkIn'),
    cell: (row) => dateTime(row.checkIn, locale, timezone),
    kind: 'date',
  },
  {
    key: 'check-out',
    label: _('hospitality_core.col.checkOut'),
    cell: (row) => dateTime(row.checkOut, locale, timezone),
    kind: 'date',
  },
  {
    key: 'status',
    label: _('hospitality_core.col.status'),
    cell: (row) => badge(_(`hospitality_core.stayState.${row.state}`), workflowTone(row.state), row.state),
    kind: 'status',
  },
]

export const folioDetailFeedback = (
  _: Translator,
  status?: string | null,
  errors: readonly string[] = [],
): TemplateResult | null => {
  if (status === 'charge-posted')
    return (
      <Notice
        title={_('hospitality_core.folio.feedback.chargePosted')}
        message={_('hospitality_core.folio.feedback.chargePostedHint')}
        tone="positive"
      />
    )
  if (status === 'charge-voided')
    return (
      <Notice
        title={_('hospitality_core.folio.feedback.chargeVoided')}
        message={_('hospitality_core.folio.feedback.chargeVoidedHint')}
        tone="positive"
      />
    )
  if (errors.length)
    return <Notice title={_('hospitality_core.feedback.invalid')} message={errors.join(' ')} tone="danger" />
  return null
}
