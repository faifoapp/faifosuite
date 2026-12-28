import { prepareCollectionTable } from '../../../ui/index.ts'
import { ListScreenFrame } from '../../../ui/list-screen.tsx'
import { collectionTable, emptyState } from '../../../ui/page-kit.ts'
import type { DataTable, Frame } from '../../../ui/page-kit.ts'
import { stayColumns } from './shared/stay.tsx'
import type { StayRow } from './shared/stay.tsx'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'

export const staysScreen = (
  _: Translator,
  rows: StayRow[],
  locale: string,
  timezone: string,
  frame: Frame,
  /** What the route decided about the table, notably the groups it is read by. */
  table?: Partial<DataTable<StayRow>>,
): TemplateResult => {
  const collection = prepareCollectionTable(
    _,
    frame,
    { columns: stayColumns(_, locale, timezone), rows, id: (row) => row.id, ...table },
    { paginate: !table?.groups },
  )
  return (
    <ListScreenFrame
      translator={_}
      title={_('hospitality_core.screen.stays.title')}
      frame={collection.frame}
      body={
        collection.table.rows.length || table?.groups?.length
          ? collectionTable(_, collection.table)
          : emptyState(_('hospitality_core.screen.stays.empty'), _('hospitality_core.screen.stays.emptyHint'))
      }
    />
  )
}
