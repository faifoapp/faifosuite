import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import {
  badge,
  collectionActions,
  collectionControls,
  collectionTable,
  emptyState,
  icon,
  inline,
  LinkButton,
  ListPage,
  prepareCollectionTable,
  modalWorkspace,
  shell,
} from '../../../../ui/page-kit.ts'
import type { Column, DataTable, Frame } from '../../../../ui/page-kit.ts'
import { guideFrame, guideLang, noMatchState, searchedFrame, searchedTable } from '../page-view.tsx'
import type { SearchedList } from '../page-view.tsx'
import { PickingTypeHelp } from './components/help.tsx'
import { pickingTypeCreateModal } from './create.tsx'
import type { PickingTypeCreateModalOptions } from './create.tsx'

export type PickingTypeListRow = {
  id: string
  name: string
  code: string
  warehouse: string
  source: string
  destination: string
  createBackorder: string
}

export type PickingTypesListScreenOptions = {
  rows: PickingTypeListRow[]
  /** Locale-aware `/admin/stock/picking-types/new` URL supplied by the route. */
  createHref: string | null
  /** The search or filter leaves none of the records there are. */
  noMatch?: boolean
  table?: Partial<DataTable<PickingTypeListRow>>
}

const selectionLabel = (_: Translator, group: string, value: string): string => {
  const key = `stock_backend.${group}.${value}`
  return _.resolves(key) ? _(key) : value
}

const operationTone = (code: string): 'info' | 'positive' | 'neutral' => {
  if (code === 'incoming') return 'positive'
  if (code === 'outgoing') return 'info'
  return 'neutral'
}

export const pickingTypeListColumns = (_: Translator): Array<Column<PickingTypeListRow>> => [
  {
    key: 'name',
    label: _('stock_backend.pickingType.col.name'),
    cell: (row) => row.name,
    priority: 'primary',
    width: 'wide',
  },
  {
    key: 'code',
    label: _('stock_backend.pickingType.col.code'),
    cell: (row) => badge(selectionLabel(_, 'pickingType', row.code), operationTone(row.code), row.code),
    kind: 'status',
    priority: 'secondary',
  },
  {
    key: 'warehouse',
    label: _('stock_backend.pickingType.col.warehouse'),
    cell: (row) => row.warehouse || '—',
    priority: 'secondary',
  },
  {
    key: 'route',
    label: _('stock_backend.pickingType.col.route'),
    cell: (row) => `${row.source || '—'} → ${row.destination || '—'}`,
  },
  {
    key: 'createBackorder',
    label: _('stock_backend.pickingType.col.backorder'),
    cell: (row) => badge(selectionLabel(_, 'backorder', row.createBackorder)),
    optional: true,
  },
]

/** List-only operation-type surface. Creation belongs to the dedicated `/new` form. */
export const pickingTypesListScreen = (
  _: Translator,
  options: PickingTypesListScreenOptions,
  frame: Frame = {},
): TemplateResult => {
  const collection = prepareCollectionTable(
    _,
    frame,
    {
      columns: pickingTypeListColumns(_),
      rows: options.rows,
      id: (row) => row.id,
      ...options.table,
    },
    { paginate: !options.table?.groups },
  )
  const incomingCount = options.rows.filter((row) => row.code === 'incoming').length
  const outgoingCount = options.rows.filter((row) => row.code === 'outgoing').length
  const internalCount = options.rows.filter((row) => row.code === 'internal').length
  const selection = options.table?.selection ?? collection.frame.chrome?.selection

  return shell(
    _,
    _('stock_backend.pickingTypes'),
    <>
      <ListPage
        variant="operational"
        frame={collection.frame}
        title={_('stock_backend.pickingType.title')}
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
        controls={collectionControls(_, _('stock_backend.pickingType.title'), collection.frame)}
        footer={inline([
          badge(`${_('stock_backend.pickingType.summary.incoming')}: ${incomingCount}`, 'positive'),
          badge(`${_('stock_backend.pickingType.summary.outgoing')}: ${outgoingCount}`, 'info'),
          badge(`${_('stock_backend.pickingType.summary.internal')}: ${internalCount}`, 'neutral'),
        ])}
        body={
          options.rows.length || options.table?.groups?.length
            ? collectionTable(_, collection.table)
            : options.noMatch
              ? noMatchState(_)
              : emptyState(_('stock_backend.pickingType.empty'), _('stock_backend.pickingType.emptyHint'), {
                  icon: icon('truck'),
                })
        }
      />
      <PickingTypeHelp lang={guideLang(_)} id="stock-picking-types-help" />
    </>,
    guideFrame(_, collection.frame, 'stock_backend.pickingType.help'),
  )
}

/** `create` is the native form over the list, open when a create link or a refused form asks for it. */
export type PickingTypesPageData = SearchedList<PickingTypeListRow> & {
  create: PickingTypeCreateModalOptions | null
}

export const pickingTypesPageView = (_: Translator, frame: Frame, data: PickingTypesPageData) => {
  const list = pickingTypesListScreen(
    _,
    { rows: data.rows, table: searchedTable(data), createHref: data.createHref, noMatch: data.noMatch },
    searchedFrame(frame, data.searchBar),
  )
  return data.create ? modalWorkspace(list, pickingTypeCreateModal(_, data.create)) : list
}
