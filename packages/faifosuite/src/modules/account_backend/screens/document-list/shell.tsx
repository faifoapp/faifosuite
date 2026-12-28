import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import { withGuide } from '../guide-data.ts'
import type { DocumentListData } from './types.ts'

/** Title and the way to a new document, then the search bar, the table and its totals. */
export const documentListView = (_: Translator, frame: Frame, data: DocumentListData): TemplateResult => {
  const parts = rowListIslands(data.list)
  return shell(
    _,
    data.title,
    <ListPage
      variant="operational"
      frame={frame}
      title={data.title}
      headerActions={parts.header ?? undefined}
      controls={parts.controls}
      body={parts.body}
      footer={parts.footer}
    />,
    { ...withGuide(frame, data.help), chrome: null, topbar: false },
  )
}
