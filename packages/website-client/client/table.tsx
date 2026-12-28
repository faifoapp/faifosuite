// Every Studio table. `FaifoTable` owns the grid; this adds what a Studio screen needs around it: an
// empty state that can offer an action, Vietnamese labels, and labelled rows on a narrow screen.
import { EmptyState, FaifoTable } from 'faifo-design'
import type { FaifoTableServerProps } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { tr } from './i18n.ts'

export type StudioColumn<Row> = FaifoTableServerProps<Row>['columns'][number]
export type StudioTableProps<Row> = {
  columns: StudioColumn<Row>[]
  rows: readonly Row[]
  id: (row: Row) => string
  /** The record a row opens. The first column carries the link, so it must hold plain content. */
  rowHref?: (row: Row) => string
  /** Names the table for assistive technology where no heading above it does. */
  caption?: string
  /** Say what is missing on this screen; the default only says there is nothing. */
  emptyTitle?: string
  emptyMessage?: string
  emptyActions?: JSXChild
}

export const StudioTable = <Row,>(props: StudioTableProps<Row>) => {
  const emptyTitle = props.emptyTitle ?? tr('website.table.empty')
  return props.rows.length ? (
    <FaifoTable<Row>
      columns={props.columns}
      rows={props.rows}
      id={props.id}
      rowHref={props.rowHref}
      caption={props.caption}
      responsive="stack"
      labels={{
        region: props.caption ?? tr('website.table.region'),
        selectAll: tr('website.table.selectAll'),
        selectRow: tr('website.table.selectRow'),
        sortedAscending: tr('website.table.sortedAscending'),
        sortedDescending: tr('website.table.sortedDescending'),
        previousPage: tr('website.list.previous'),
        nextPage: tr('website.list.next'),
        loading: tr('website.table.loading'),
        loadError: tr('website.table.loadError'),
        retry: tr('website.table.retry'),
        empty: emptyTitle,
        emptyHint: props.emptyMessage ?? '',
      }}
    />
  ) : (
    <EmptyState title={emptyTitle} message={props.emptyMessage ?? ''} actions={props.emptyActions} />
  )
}
