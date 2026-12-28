import {
  badge,
  collectionActions,
  collectionControls,
  collectionTable,
  emptyState,
  icon,
  LinkButton,
  ListPage,
  prepareCollectionTable,
  modalWorkspace,
  shell,
} from '../../../../ui/page-kit.ts'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { Column, DataTable, Frame } from '../../../../ui/page-kit.ts'
import { LotHelp } from '../lot/components/help.tsx'
import type { LotCondition } from './condition.ts'
import { noMatchState, searchedFrame, searchedTable } from '../page-view.tsx'
import type { SearchedList } from '../page-view.tsx'
import { lotCreateModal } from './create.tsx'
import type { LotCreateModalOptions } from './create.tsx'

const CONDITION_TONES: Record<LotCondition, 'positive' | 'neutral' | 'warning' | 'danger'> = {
  archived: 'neutral',
  quarantined: 'danger',
  depleted: 'neutral',
  expired: 'danger',
  expiring: 'warning',
  valid: 'positive',
  noExpiry: 'positive',
}

export type LotListRow = {
  id: string
  name: string
  product: string
  reference: string
  onHand: string
  onHandValue: number
  active: boolean
  condition: LotCondition
  /** K51: the names of the warehouses holding some of the lot. */
  warehouses?: string
  /** The expiry date as the reader writes it, or empty. */
  expiry: string
  /** Localized detail URL supplied by the route. */
  href: string
}

export type LotsListScreenOptions = {
  rows: LotListRow[]
  /** Localized `/admin/stock/lots/new` URL supplied by the route. */
  createHref: string | null
  /** The search or filter leaves none of the records there are. */
  noMatch?: boolean
  total?: number
  table?: Partial<DataTable<LotListRow>>
}

export const lotListColumns = (_: Translator): Array<Column<LotListRow>> => [
  {
    key: 'name',
    label: _('stock_backend.lot.list.col.name'),
    cell: (row) => row.name,
    priority: 'primary',
    width: 'wide',
  },
  {
    key: 'product',
    label: _('stock_backend.lot.list.col.product'),
    cell: (row) => row.product,
    priority: 'secondary',
  },
  {
    key: 'reference',
    label: _('stock_backend.lot.list.col.reference'),
    cell: (row) => row.reference || '—',
  },
  {
    key: 'onHand',
    label: _('stock_backend.lot.list.col.onHand'),
    cell: (row) => row.onHand,
    kind: 'number',
    align: 'end',
  },
  {
    key: 'expiry',
    label: _('stock_backend.lot.list.col.expiry'),
    cell: (row) => row.expiry || '—',
  },
  {
    key: 'condition',
    label: _('stock_backend.lot.list.col.status'),
    cell: (row) =>
      badge(_(`stock_backend.lot.condition.${row.condition}`), CONDITION_TONES[row.condition], row.condition),
    kind: 'status',
  },
]

/** List-only lot/serial surface. Creation belongs to the dedicated `/new` form. */
export const lotsListScreen = (
  _: Translator,
  options: LotsListScreenOptions,
  frame: Frame = {},
): TemplateResult => {
  const collection = prepareCollectionTable(
    _,
    frame,
    {
      columns: lotListColumns(_),
      rows: options.rows,
      id: (row) => row.id,
      rowHref: (row) => row.href,
      ...options.table,
    },
    { paginate: options.total === undefined && !options.table?.groups },
  )
  const total = options.total ?? options.rows.length

  return shell(
    _,
    _('stock_backend.lots'),
    <>
      <ListPage
        variant="operational"
        frame={collection.frame}
        title={_('stock_backend.lot.list.title')}
        controls={collectionControls(_, _('stock_backend.lot.list.title'), collection.frame)}
        headerActions={
          options.createHref ? (
            <LinkButton
              label={_('stock_backend.action.create')}
              href={options.createHref}
              variant="primary"
            />
          ) : null
        }
        actions={collectionActions(_, collection.frame)}
        footer={`${_('stock_backend.lot.list.summary.total')}: ${String(total)}`}
        body={
          options.rows.length || options.table?.groups?.length
            ? collectionTable(_, collection.table)
            : options.noMatch
              ? noMatchState(_)
              : emptyState(_('stock_backend.lot.list.empty'), _('stock_backend.lot.list.emptyHint'), {
                  icon: icon('package'),
                })
        }
      />
      <LotHelp lang={_.locale === 'en' ? 'en' : 'vi'} id="stock-lots-help" />
    </>,
    {
      ...collection.frame,
      chrome: null,
      topbar: false,
      ...(collection.frame.applications
        ? { applications: { ...collection.frame.applications, helpLabel: _('stock_backend.lot.help') } }
        : {}),
    },
  )
}

/** `create` is the native form over the list, open when a create link or a refused form asks for it. */
export type LotsPageData = SearchedList<LotListRow> & { create: LotCreateModalOptions | null }

export const lotsPageView = (_: Translator, frame: Frame, data: LotsPageData) => {
  const list = lotsListScreen(
    _,
    { rows: data.rows, table: searchedTable(data), createHref: data.createHref, noMatch: data.noMatch },
    searchedFrame(frame, data.searchBar),
  )
  return data.create ? modalWorkspace(list, lotCreateModal(_, data.create)) : list
}
