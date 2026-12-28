import type { ClientPageView } from '../../../../ui/client-page.ts'
import { collectionTable, prepareCollectionTable, stack } from '../../../../ui/page-kit.ts'
import { ListScreenFrame } from '../page-frame.tsx'
import { listFrame, type ListChromeData } from '../list-chrome.ts'
import { empty, figure, ledgerTableConfig, statRow, type AnyRow } from '../shared.tsx'

export type LedgerPageData = ListChromeData & { rows: AnyRow[]; totals: AnyRow }

/**
 * A period of the ledger.
 *
 * It opens with the five figures a statement opens with, because the question
 * asked of a ledger is almost never about one entry: it is what came in, what
 * went out, and where that left the balance. The window, the wallet and the kind
 * of entry are chosen in the chrome above, and every figure here answers under
 * that same filter.
 */
export const ledgerPageView: ClientPageView<LedgerPageData> = (_, frame, data) => {
  const { rows, totals } = data
  const collection = prepareCollectionTable(
    _,
    listFrame(frame, data),
    ledgerTableConfig(_, rows, { frame }),
    {
      paginate: false,
    },
  )
  return (
    <ListScreenFrame
      translator={_}
      title={_('loyalty_backend.ledger.title')}
      help="ledger"
      frame={collection.frame}
      body={stack([
        statRow([
          {
            id: 'entries',
            label: _('loyalty_backend.stat.entries'),
            value: figure(totals.entries),
          },
          {
            id: 'credit',
            label: _('loyalty_backend.stat.credit'),
            value: `+${figure(totals.credit)}`,
            tone: 'positive',
          },
          {
            id: 'debit',
            label: _('loyalty_backend.stat.debit'),
            value: figure(totals.debit),
            tone: 'danger',
          },
          {
            id: 'closing',
            label: _('loyalty_backend.stat.closing'),
            value: figure(totals.closing),
          },
          {
            id: 'opening',
            label: _('loyalty_backend.stat.opening'),
            value: figure(totals.opening),
          },
        ]),
        collection.table.rows.length ? collectionTable(_, collection.table) : empty(_),
      ])}
    />
  )
}
