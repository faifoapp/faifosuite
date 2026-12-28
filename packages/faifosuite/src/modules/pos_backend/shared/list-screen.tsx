import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { RowListProps } from '../../../ui/client/row-list-island.tsx'
import { collectionActions, ListPage, shell, type Frame } from '../../../ui/page-kit.ts'
import { rowListIslands } from '../../../ui/row-list-islands.ts'
import type { PosLang } from './fields.tsx'
import { PosHelp, type PosGuide } from './help.tsx'

export type PosListPageData = {
  title: string
  guide: PosGuide
  lang: PosLang
  list: RowListProps
}

/** Every list of the module: the title and its create actions, then the shared collection islands. */
export const posListPageView = (_: Translator, frame: Frame, data: PosListPageData): TemplateResult => {
  const islands = rowListIslands(data.list)
  return shell(
    _,
    data.title,
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={data.title}
        headerActions={islands.header}
        actions={collectionActions(_, frame)}
        controls={islands.controls}
        body={islands.body}
        footer={islands.footer}
      />
      <PosHelp guide={data.guide} lang={data.lang} />
    </>,
    { ...frame, chrome: null, topbar: false },
  )
}
