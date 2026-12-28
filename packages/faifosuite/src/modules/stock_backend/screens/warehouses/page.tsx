import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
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
  prepareCollectionTable,
  modalWorkspace,
  shell,
} from '../../../../ui/page-kit.ts'
import type { Column, DataTable, Frame } from '../../../../ui/page-kit.ts'
import { WarehouseHelp } from './components/help.tsx'
import { noMatchState, searchedFrame, searchedTable } from '../page-view.tsx'
import type { SearchedList } from '../page-view.tsx'
import { warehouseCreateModal } from './create.tsx'
import type { WarehouseCreateModalOptions } from './create.tsx'

export type WarehouseListRow = {
  id: string
  name: string
  code: string
  receptionSteps: string
  deliverySteps: string
  locationCount?: number | null
  transferCount?: number | null
}

export type WarehousesListScreenOptions = {
  rows: WarehouseListRow[]
  /** Localized `/admin/stock/warehouses/new` URL supplied by the route. */
  createHref: string | null
  /** The search or filter leaves none of the records there are. */
  noMatch?: boolean
  total?: number
  table?: Partial<DataTable<WarehouseListRow>>
}

const selectionLabel = (_: Translator, group: string, value: string): string => {
  const key = `stock_backend.${group}.${value}`
  return _.resolves(key) ? _(key) : value
}

export const warehouseListColumns = (_: Translator): Array<Column<WarehouseListRow>> => [
  {
    key: 'name',
    label: _('stock_backend.warehouse.col.name'),
    cell: (row) => row.name,
    priority: 'primary',
    width: 'wide',
  },
  {
    key: 'code',
    label: _('stock_backend.warehouse.col.code'),
    cell: (row) => code(row.code, 'identifier'),
    kind: 'identifier',
    priority: 'secondary',
  },
  {
    key: 'receptionSteps',
    label: _('stock_backend.warehouse.col.reception'),
    cell: (row) => badge(selectionLabel(_, 'receptionSteps', row.receptionSteps)),
  },
  {
    key: 'deliverySteps',
    label: _('stock_backend.warehouse.col.delivery'),
    cell: (row) => badge(selectionLabel(_, 'deliverySteps', row.deliverySteps)),
  },
  {
    key: 'locationCount',
    label: _('stock_backend.warehouse.col.locations'),
    kind: 'number',
    align: 'end',
    cell: (row) => (row.locationCount == null ? '—' : String(row.locationCount)),
  },
  {
    key: 'transferCount',
    label: _('stock_backend.warehouse.col.transfers'),
    kind: 'number',
    align: 'end',
    cell: (row) => (row.transferCount == null ? '—' : String(row.transferCount)),
  },
]

/** List-only warehouse surface. Creation belongs to the dedicated `/new` form. */
export const warehousesListScreen = (
  _: Translator,
  options: WarehousesListScreenOptions,
  frame: Frame = {},
): TemplateResult => {
  const collection = prepareCollectionTable(
    _,
    frame,
    {
      columns: warehouseListColumns(_),
      rows: options.rows,
      id: (row) => row.id,
      ...options.table,
    },
    { paginate: options.total === undefined && !options.table?.groups },
  )
  const total = options.total ?? options.rows.length
  const selection = options.table?.selection ?? collection.frame.chrome?.selection

  return shell(
    _,
    _('stock_backend.warehouses'),
    <>
      <ListPage
        variant="operational"
        frame={collection.frame}
        title={_('stock_backend.warehouse.title')}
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
        controls={collectionControls(_, _('stock_backend.warehouse.title'), collection.frame)}
        footer={`${_('stock_backend.warehouse.summary.total')}: ${String(total)}`}
        body={
          options.rows.length || options.table?.groups?.length
            ? collectionTable(_, collection.table)
            : options.noMatch
              ? noMatchState(_)
              : emptyState(_('stock_backend.warehouse.empty'), _('stock_backend.warehouse.emptyHint'), {
                  icon: icon('warehouse'),
                })
        }
      />
      <WarehouseHelp
        lang={_.locale === 'en' ? 'en' : 'vi'}
        id="stock-warehouses-help"
        translate={(message) => _(message)}
      />
    </>,
    {
      ...collection.frame,
      chrome: null,
      topbar: false,
      ...(collection.frame.applications
        ? { applications: { ...collection.frame.applications, helpLabel: _('stock_backend.warehouse.help') } }
        : {}),
    },
  )
}

/** `create` is the native form over the list, open when a create link or a refused form asks for it. */
export type WarehousesPageData = SearchedList<WarehouseListRow> & {
  create: WarehouseCreateModalOptions | null
}

export const warehousesPageView = (_: Translator, frame: Frame, data: WarehousesPageData) => {
  const list = warehousesListScreen(
    _,
    { rows: data.rows, table: searchedTable(data), createHref: data.createHref, noMatch: data.noMatch },
    searchedFrame(frame, data.searchBar),
  )
  return data.create ? modalWorkspace(list, warehouseCreateModal(_, data.create)) : list
}
