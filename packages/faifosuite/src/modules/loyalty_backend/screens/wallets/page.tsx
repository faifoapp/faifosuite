import type { ClientPageView } from '../../../../ui/client-page.ts'
import {
  badge,
  collectionTable,
  inFrameScope,
  linkButton,
  prepareCollectionTable,
  RecordForm,
  Section,
  stack,
  Surface,
  type FormField,
} from '../../../../ui/page-kit.ts'
import { ListScreenFrame } from '../page-frame.tsx'
import { listFrame, type ListChromeData } from '../list-chrome.ts'
import { empty, figure, labelOf, percent, statRow, type AnyRow, walletStateBadge } from '../shared.tsx'

export type WalletsPageData = ListChromeData & {
  wallets: AnyRow[]
  totals: AnyRow
  createFields: FormField[]
  errors: string[]
}

/** The wallets and cards of the company, and the form that opens one more. */
export const walletsPageView: ClientPageView<WalletsPageData> = (_, frame, data) => {
  const { wallets, totals, createFields, errors } = data
  const collection = prepareCollectionTable(
    _,
    listFrame(frame, data),
    {
      rows: wallets,
      id: (row) => String(row.id),
      columns: [
        {
          key: 'code',
          label: _('loyalty_backend.field.code'),
          cell: (row) =>
            linkButton({
              label: String(row.code),
              href: inFrameScope(frame, `/admin/loyalty/wallets/${String(row.id)}`),
              variant: 'tertiary',
            }),
          priority: 'primary',
          kind: 'identifier',
        },
        {
          key: 'partner',
          label: _('loyalty_backend.field.partner'),
          cell: (row) => String(row.partnerName ?? '—'),
          kind: 'person',
        },
        {
          key: 'program',
          label: _('loyalty_backend.field.program'),
          cell: (row) =>
            row.programId
              ? linkButton({
                  label: String(row.programName ?? row.programId),
                  href: inFrameScope(frame, `/admin/loyalty/programs/${String(row.programId)}`),
                  variant: 'tertiary',
                })
              : '—',
        },
        {
          key: 'unit',
          label: _('loyalty_backend.field.unit'),
          cell: (row) => badge(labelOf(_, 'walletUnit', row.unit), 'neutral', String(row.unit)),
        },
        {
          key: 'balance',
          label: _('loyalty_backend.field.balance'),
          cell: (row) => figure(row.balance),
          align: 'end',
          kind: 'number',
        },
        // Reserved is money already promised to an order in flight. It is
        // the difference between what the balance says and what the guest
        // can actually spend, so both are shown.
        {
          key: 'available',
          label: _('loyalty_backend.field.available'),
          cell: (row) => figure(row.available),
          align: 'end',
          kind: 'number',
          optional: true,
        },
        {
          key: 'state',
          label: _('loyalty_backend.field.state'),
          cell: (row) => walletStateBadge(_, row),
          kind: 'status',
        },
        {
          key: 'expires',
          label: _('loyalty_backend.field.expiresAt'),
          cell: (row) => (row.expiresAt ? String(row.expiresAt).slice(0, 10) : '—'),
          kind: 'date',
        },
      ],
    },
    { paginate: false },
  )
  return (
    <ListScreenFrame
      translator={_}
      title={_('loyalty_backend.wallets.title')}
      help="wallets"
      frame={collection.frame}
      body={stack([
        statRow([
          {
            id: 'total',
            label: _('loyalty_backend.stat.wallets'),
            value: figure(totals.total),
          },
          {
            id: 'balance',
            label: _('loyalty_backend.stat.balance'),
            value: figure(totals.balance),
          },
          {
            id: 'active',
            label: _('loyalty_backend.stat.walletsActive'),
            value: figure(totals.active),
            detail: percent(totals.active, totals.total),
            tone: 'positive',
          },
          {
            id: 'locked',
            label: _('loyalty_backend.stat.walletsLocked'),
            value: figure(totals.locked),
            detail: percent(totals.locked, totals.total),
            tone: 'warning',
          },
          {
            id: 'expired',
            label: _('loyalty_backend.stat.walletsExpired'),
            value: figure(totals.expired),
            detail: percent(totals.expired, totals.total),
            tone: 'danger',
          },
        ]),
        collection.table.rows.length ? collectionTable(_, collection.table) : empty(_),
        <Section
          title={_('loyalty_backend.action.createWallet')}
          body={
            <Surface
              body={
                <RecordForm
                  action={inFrameScope(frame, '/admin/loyalty/wallets')}
                  fields={createFields}
                  errors={errors}
                  submit={_('loyalty_backend.action.createWallet')}
                  submitVariant="primary"
                />
              }
            />
          }
        />,
      ])}
    />
  )
}
