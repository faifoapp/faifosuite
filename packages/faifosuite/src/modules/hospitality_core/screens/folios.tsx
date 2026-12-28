import { prepareCollectionTable } from '../../../ui/index.ts'
import { ListScreenFrame } from '../../../ui/list-screen.tsx'
import { collectionTable, emptyState } from '../../../ui/page-kit.ts'
import { folioColumns } from './shared/folio.tsx'
import type { FolioRow } from './shared/folio.tsx'
import type { DataTable, Frame } from '../../../ui/page-kit.ts'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'

export const foliosScreen = (
  _: Translator,
  rows: FolioRow[],
  locale: string,
  timezone: string,
  frame: Frame,
  /** What the route decided about the table, notably the groups it is read by. */
  table?: Partial<DataTable<FolioRow>>,
): TemplateResult => {
  const collection = prepareCollectionTable(
    _,
    frame,
    { columns: folioColumns(_, locale, timezone), rows, id: (row) => row.id, ...table },
    { paginate: !table?.groups },
  )
  return (
    <ListScreenFrame
      translator={_}
      title={_('hospitality_core.screen.folios.title')}
      frame={collection.frame}
      body={
        collection.table.rows.length || table?.groups?.length
          ? collectionTable(_, collection.table)
          : emptyState(
              _('hospitality_core.screen.folios.empty'),
              _('hospitality_core.screen.folios.emptyHint'),
            )
      }
    />
  )
}
