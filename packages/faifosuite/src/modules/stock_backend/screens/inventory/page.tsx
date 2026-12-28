import { Inline, Link, Stack } from 'faifo-design'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import {
  badge,
  code,
  collectionActions,
  collectionControls,
  collectionTable,
  emptyState,
  icon,
  LinkButton,
  ListPage,
  Notice,
  prepareCollectionTable,
  shell,
} from '../../../../ui/page-kit.ts'
import type { Column, DataTable, Frame } from '../../../../ui/page-kit.ts'
import { guideLang, searchedFrame, searchedTable } from '../page-view.tsx'
import type { SearchedList } from '../page-view.tsx'
import { InventoryHelp } from './components/help.tsx'

export type InventoryBalanceRow = {
  id: string
  product: string
  /** The product's page (P24), when the reader may open it. */
  productHref?: string | null
  reference: string
  location: string
  lot: string
  /** The lot's expiry as the reader writes it, or empty. */
  expiry?: string
  /** K28: the lot is expired, past its removal date or quarantined, so nothing of it is available. */
  blocked?: boolean
  /** K58: when the goods first came into this location, as the reader writes dates. */
  inDate?: string
  /** K58: the moves of this product or lot, when the reader may open the history. */
  historyHref?: string | null
  /** K58: the replenishment rule for this product and location, or the rules for the product. */
  replenishHref?: string | null
  quantity: string
  reserved: string
  available: string
}
export type InventoryScreenOptions = {
  rows: InventoryBalanceRow[]
  /** A count needs something to count and somewhere to count it; until then the screen points at the setup. */
  configured: boolean
  locationsHref: string
  applied?: boolean
  errors?: readonly string[]
  createHref?: string | null
  table?: Partial<DataTable<InventoryBalanceRow>>
}
const columns = (_: Translator): Array<Column<InventoryBalanceRow>> => [
  {
    key: 'product',
    label: _('stock_backend.inventory.col.product'),
    cell: (row) => (row.productHref ? <Link label={row.product} href={row.productHref} /> : row.product),
    priority: 'primary',
  },
  {
    key: 'reference',
    label: _('stock_backend.inventory.col.reference'),
    cell: (row) => (row.reference ? code(row.reference, 'identifier') : '—'),
    priority: 'secondary',
  },
  {
    key: 'location',
    label: _('stock_backend.inventory.col.location'),
    cell: (row) => row.location,
    priority: 'secondary',
  },
  {
    key: 'lot',
    label: _('stock_backend.inventory.col.lot'),
    cell: (row) => row.lot || '—',
  },
  {
    key: 'expiry',
    label: _('stock_backend.inventory.col.expiry'),
    cell: (row) => row.expiry || '—',
  },
  {
    key: 'inDate',
    label: _('stock_backend.inventory.col.inDate'),
    cell: (row) => row.inDate || '—',
    kind: 'date',
  },
  {
    key: 'quantity',
    label: _('stock_backend.inventory.col.onHand'),
    cell: (row) => row.quantity,
    kind: 'number',
    align: 'end',
  },
  {
    key: 'reserved',
    label: _('stock_backend.inventory.col.reserved'),
    cell: (row) => row.reserved,
    kind: 'number',
    align: 'end',
  },
  {
    key: 'available',
    label: _('stock_backend.inventory.col.available'),
    cell: (row) =>
      badge(
        row.available,
        Number(row.available) > 0 ? 'positive' : Number(row.available) < 0 ? 'danger' : 'neutral',
      ),
    kind: 'number',
    align: 'end',
  },
  {
    key: 'open',
    label: _('stock_backend.inventory.col.open'),
    cell: (row) =>
      row.historyHref || row.replenishHref ? (
        <Inline
          items={[
            row.historyHref ? (
              <Link label={_('stock_backend.inventory.history')} href={row.historyHref} />
            ) : null,
            row.replenishHref ? (
              <Link label={_('stock_backend.inventory.replenish')} href={row.replenishHref} />
            ) : null,
          ].filter(Boolean)}
        />
      ) : (
        '—'
      ),
  },
]

export const inventoryScreen = (
  _: Translator,
  options: InventoryScreenOptions,
  frame: Frame,
): TemplateResult => {
  const collection = prepareCollectionTable(
    _,
    frame,
    { columns: columns(_), rows: options.rows, id: (row) => row.id, ...options.table },
    { paginate: !options.table?.groups },
  )
  return shell(
    _,
    _('stock_backend.inventory'),
    <>
      <ListPage
        variant="operational"
        frame={collection.frame}
        title={_('stock_backend.inventory.workspace.title')}
        headerActions={
          options.configured && options.createHref ? (
            <LinkButton
              href={options.createHref}
              label={_('stock_backend.adjustment.title')}
              variant="primary"
            />
          ) : null
        }
        actions={collectionActions(_, collection.frame)}
        controls={collectionControls(_, _('stock_backend.inventory'), collection.frame)}
        body={
          <Stack
            items={[
              ...(options.configured
                ? []
                : [
                    <Notice
                      tone="warning"
                      title={_('stock_backend.inventory.configuration.title')}
                      message={_('stock_backend.inventory.configuration.message')}
                      actions={
                        <LinkButton
                          href={options.locationsHref}
                          label={_('stock_backend.inventory.configuration.action')}
                          variant="secondary"
                        />
                      }
                    />,
                  ]),
              ...(options.applied
                ? [
                    <Notice
                      tone="positive"
                      title={_('stock_backend.inventory.applied.title')}
                      message={_('stock_backend.inventory.applied.message')}
                    />,
                  ]
                : []),
              ...(options.errors?.length
                ? [
                    <Notice
                      tone="danger"
                      title={_('stock_backend.invalid')}
                      message={options.errors.join(' ')}
                    />,
                  ]
                : []),
              options.rows.length || options.table?.groups?.length
                ? collectionTable(_, collection.table)
                : emptyState(_('stock_backend.inventory.empty'), _('stock_backend.inventory.emptyHint'), {
                    icon: icon('warehouse'),
                  }),
            ]}
          />
        }
      />
      <InventoryHelp lang={guideLang(_)} />
    </>,
    { ...collection.frame, chrome: null, topbar: false },
  )
}

export type InventoryPageData = SearchedList<InventoryBalanceRow> &
  Pick<InventoryScreenOptions, 'configured' | 'locationsHref' | 'applied' | 'errors'>

export const inventoryPageView = (_: Translator, frame: Frame, data: InventoryPageData) =>
  inventoryScreen(
    _,
    {
      ...data,
      // The row opens its count; the product's name inside it links to the product (P24), so the row
      // cannot also be an anchor around that name.
      table: { ...searchedTable(data), rowLink: false },
    },
    searchedFrame(frame, data.searchBar),
  )
