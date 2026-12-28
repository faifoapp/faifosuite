import type { ClientPageView } from '../../../../ui/client-page.ts'
import {
  badge,
  collectionTable,
  inFrameScope,
  prepareCollectionTable,
  stack,
} from '../../../../ui/page-kit.ts'
import { ListScreenFrame } from '../page-frame.tsx'
import { listFrame, type ListChromeData } from '../list-chrome.ts'
import { activeBadge, empty, figure, n, statRow, type AnyRow } from '../shared.tsx'

export type MembershipsPageData = ListChromeData & { rows: AnyRow[]; totals: AnyRow }

/**
 * A bounded window over the member base. Imported memberships are historical
 * evidence, so this screen never refreshes or rewrites them as a side effect of
 * reading. Archived partners stay visible and are labelled instead of revived.
 */
export const membershipsPageView: ClientPageView<MembershipsPageData> = (_, frame, data) => {
  const { rows, totals } = data
  const collection = prepareCollectionTable(
    _,
    listFrame(frame, data),
    {
      rows,
      id: (row) => String(row.id),
      rowHref: (row) =>
        inFrameScope(frame, `/admin/partner/partners/${encodeURIComponent(String(row.partnerId))}`),
      responsive: 'stack',
      columns: [
        {
          key: 'partner',
          label: _('loyalty_backend.field.partner'),
          cell: (row) => String(row.partnerName ?? row.partnerId),
          priority: 'primary',
        },
        {
          key: 'phone',
          label: _('loyalty_backend.field.phone'),
          cell: (row) => String(row.partnerPhone ?? '—'),
        },
        {
          key: 'tier',
          label: _('loyalty_backend.field.tier'),
          cell: (row) => String(row.tierName ?? row.tierCode ?? '—'),
        },
        {
          key: 'spend',
          label: _('loyalty_backend.field.rollingSpend'),
          cell: (row) => figure(row.rollingSpend),
          align: 'end',
          kind: 'number',
        },
        {
          key: 'activity',
          label: _('loyalty_backend.field.activity'),
          cell: (row) =>
            n(row.rollingSpend) > 0
              ? badge(_('loyalty_backend.state.active'), 'positive', 'active')
              : badge(_('loyalty_backend.state.dormant'), 'neutral', 'dormant'),
          kind: 'status',
        },
        {
          key: 'partnerState',
          label: _('loyalty_backend.field.partnerState'),
          cell: (row) => activeBadge(_, row.partnerActive),
          kind: 'status',
        },
      ],
    },
    { paginate: false },
  )
  return (
    <ListScreenFrame
      translator={_}
      title={_('loyalty_backend.members.title')}
      help="memberships"
      frame={collection.frame}
      body={stack([
        statRow([
          {
            id: 'members',
            label: _('loyalty_backend.stat.members'),
            value: figure(totals.total),
          },
          {
            id: 'active',
            label: _('loyalty_backend.stat.membersActive'),
            value: figure(totals.active),
          },
          {
            id: 'dormant',
            label: _('loyalty_backend.stat.membersDormant'),
            value: figure(totals.dormant),
          },
          {
            id: 'spend',
            label: _('loyalty_backend.stat.spend'),
            value: figure(totals.spend),
          },
        ]),
        collection.table.rows.length ? collectionTable(_, collection.table) : empty(_),
      ])}
    />
  )
}
