import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { emptyState } from '../../../../ui/state.tsx'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { listScreen } from '../components/list-screen.tsx'
import { WorkCenterHelp } from './help.tsx'

/** Without a list, the reader lacks the work-center read grant. */
export type WorkCentersPageData = { list: RowListProps; createHref: string | null } | { list: null }

export const workCentersPageView = (
  _: Translator,
  frame: Frame,
  data: WorkCentersPageData,
): TemplateResult => {
  const title = _('manufacturing_backend.workCenters.title')
  const help = <WorkCenterHelp lang={_.locale === 'en' ? 'en' : 'vi'} />
  if (data.list)
    return listScreen(_, frame, {
      title,
      list: data.list,
      create: { label: _('manufacturing_backend.workCenters.create'), href: data.createHref },
      help,
    })
  return shell(
    _,
    title,
    <>
      <ListPage
        variant="operational"
        frame={{ ...frame, chrome: {} }}
        context={null}
        title={title}
        body={emptyState(
          _('manufacturing_backend.workCenters.locked'),
          _('manufacturing_backend.workCenters.lockedHint'),
          { visual: 'locked' },
        )}
      />
      {help}
    </>,
    { ...frame, chrome: null, topbar: false },
  )
}
