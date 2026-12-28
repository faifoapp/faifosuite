import type { ClientPageView } from '../../../../ui/client-page.ts'
import {
  code,
  collectionTable,
  linkButton,
  modalWorkspace,
  prepareCollectionTable,
  Section,
  stack,
  type FormField,
} from '../../../../ui/page-kit.ts'
import { ListScreenFrame } from '../page-frame.tsx'
import { listFrame, type ListChromeData } from '../list-chrome.ts'
import { TierDialog } from './components/tier-dialog.tsx'
import { activeBadge, empty, figure, type AnyRow } from '../shared.tsx'

export type TiersPageData = ListChromeData & {
  tiers: Array<AnyRow & { href: string }>
  action: string
  closeHref: string
  createHref: string
  /** Present while the tier dialog is open. */
  tierFields?: FormField[]
  tierErrors: string[]
  /** The tier the dialog edits; none when it adds one. */
  tier: AnyRow | null
}

/** Company-wide tiers with a rolling spend window on each threshold. */
export const tiersPageView: ClientPageView<TiersPageData> = (_, frame, data) => {
  const collection = prepareCollectionTable(
    _,
    listFrame(frame, data),
    {
      rows: data.tiers,
      id: (row) => String(row.id),
      rowHref: (row) => row.href,
      rowLink: false,
      responsive: 'stack',
      columns: [
        {
          key: 'name',
          label: _('loyalty_backend.field.name'),
          cell: (row) => String(row.name),
          priority: 'primary',
        },
        {
          key: 'code',
          label: _('loyalty_backend.field.code'),
          cell: (row) => code(String(row.code)),
        },
        {
          key: 'minimum',
          label: _('loyalty_backend.field.minimumSpend'),
          cell: (row) => figure(row.minimumSpend),
          align: 'end',
        },
        {
          key: 'window',
          label: _('loyalty_backend.field.windowMonths'),
          cell: (row) => figure(row.windowMonths ?? 12),
          align: 'end',
        },
        {
          key: 'sequence',
          label: _('loyalty_backend.field.sequence'),
          cell: (row) => figure(row.sequence),
          align: 'end',
        },
        {
          key: 'state',
          label: _('loyalty_backend.field.state'),
          cell: (row) => activeBadge(_, row.active),
        },
      ],
    },
    { paginate: true },
  )
  const page = (
    <ListScreenFrame
      translator={_}
      title={_('loyalty_backend.memberships.title')}
      help="tiers"
      frame={collection.frame}
      headerActions={linkButton({
        label: _('loyalty_backend.action.addTier'),
        href: data.createHref,
        variant: 'primary',
      })}
      body={stack([
        <Section
          title={_('loyalty_backend.tiers.title')}
          description={_('loyalty_backend.tiers.hint')}
          body={collection.table.rows.length ? collectionTable(_, collection.table) : empty(_)}
        />,
      ])}
    />
  )
  if (!data.tierFields) return page
  return modalWorkspace(page, <TierDialog _={_} data={data} />)
}
