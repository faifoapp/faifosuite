import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import {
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
import type { Column, DataTable, Frame } from '../../../../ui/page-kit.ts'
import { guideFrame, guideLang, noMatchState, searchedFrame, searchedTable } from '../page-view.tsx'
import type { SearchedList } from '../page-view.tsx'
import { StockRoutesHelp } from './components/help.tsx'
import { stockRouteCreateModal } from './create.tsx'
import type { StockRouteCreateModalOptions } from './create.tsx'

export type StockRouteListRow = {
  id: string
  name: string
  sequence: number
  ruleCount: number
  sources?: string
  destinations?: string
  ruleActions?: string
  /** Localized detail URL supplied by the route. */
  href: string
}

export type StockRoutesListScreenOptions = {
  rows: StockRouteListRow[]
  /** Localized `/admin/stock/routes/new` URL supplied by the route. */
  createHref: string | null
  /** The search or filter leaves none of the records there are. */
  noMatch?: boolean
  total?: number
  table?: Partial<DataTable<StockRouteListRow>>
}

export const stockRouteListColumns = (_: Translator): Array<Column<StockRouteListRow>> => [
  {
    key: 'name',
    label: _('stock_backend.stockRoute.list.col.name'),
    cell: (row) => row.name,
    priority: 'primary',
    width: 'wide',
  },
  {
    key: 'sequence',
    label: _('stock_backend.stockRoute.list.col.sequence'),
    cell: (row) => String(row.sequence),
    kind: 'number',
  },
  {
    key: 'ruleCount',
    label: _('stock_backend.stockRoute.list.col.rules'),
    cell: (row) => String(row.ruleCount),
    kind: 'number',
    priority: 'secondary',
  },
  {
    key: 'sources',
    label: _('stock_backend.stockRoute.list.col.sources'),
    wrap: true,
    cell: (row) => row.sources || '—',
  },
  {
    key: 'destinations',
    label: _('stock_backend.stockRoute.list.col.destinations'),
    wrap: true,
    cell: (row) => row.destinations || '—',
  },
  {
    key: 'ruleActions',
    label: _('stock_backend.stockRoute.list.col.actions'),
    wrap: true,
    cell: (row) => row.ruleActions || '—',
  },
]

/** List-only supply-route surface. Creation belongs to the dedicated `/new` form. */
export const stockRoutesListScreen = (
  _: Translator,
  options: StockRoutesListScreenOptions,
  frame: Frame = {},
): TemplateResult => {
  const collection = prepareCollectionTable(
    _,
    frame,
    {
      columns: stockRouteListColumns(_),
      rows: options.rows,
      id: (row) => row.id,
      rowHref: (row) => row.href,
      ...options.table,
    },
    { paginate: options.total === undefined && !options.table?.groups },
  )
  const total = options.total ?? options.rows.length
  const selection = options.table?.selection ?? collection.frame.chrome?.selection

  return shell(
    _,
    _('stock_backend.routes'),
    <>
      <ListPage
        variant="operational"
        frame={collection.frame}
        title={_('stock_backend.stockRoute.list.title')}
        headerActions={
          options.createHref ? (
            <LinkButton
              label={_('stock_backend.action.create')}
              href={options.createHref}
              variant="primary"
            />
          ) : null
        }
        actions={collectionActions(_, collection.frame, undefined, selection)}
        controls={collectionControls(_, _('stock_backend.stockRoute.list.title'), collection.frame)}
        footer={`${_('stock_backend.stockRoute.list.summary.total')}: ${String(total)}`}
        body={
          options.rows.length || options.table?.groups?.length
            ? collectionTable(_, collection.table)
            : options.noMatch
              ? noMatchState(_)
              : emptyState(
                  _('stock_backend.stockRoute.list.empty'),
                  _('stock_backend.stockRoute.list.emptyHint'),
                  { icon: icon('sliders-horizontal') },
                )
        }
      />
      <StockRoutesHelp lang={guideLang(_)} id="stock-routes-list-help" />
    </>,
    guideFrame(_, collection.frame, 'stock_backend.stockRoute.list.help'),
  )
}

/** `create` is the native form over the list, open when a create link or a refused form asks for it. */
export type StockRoutesPageData = SearchedList<StockRouteListRow> & {
  create: StockRouteCreateModalOptions | null
}

export const stockRoutesPageView = (_: Translator, frame: Frame, data: StockRoutesPageData) => {
  const list = stockRoutesListScreen(
    _,
    { rows: data.rows, table: searchedTable(data), createHref: data.createHref, noMatch: data.noMatch },
    searchedFrame(frame, data.searchBar),
  )
  return data.create ? modalWorkspace(list, stockRouteCreateModal(_, data.create)) : list
}
