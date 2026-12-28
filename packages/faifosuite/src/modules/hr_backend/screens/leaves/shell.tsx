import type { Translator } from '@faifoapp/ketjs'
import { collectionActions, ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { HrHelp, hrFrame } from '../shared/help.tsx'
import { leaveGuide } from './help-content.ts'

export type LeavesPageData = { list: RowListProps }

/** The leave approvals list, drawn by the server on a direct visit and by the client otherwise. */
export const leavesPageView = (_: Translator, frame: Frame, data: LeavesPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const islands = rowListIslands(data.list)
  return shell(
    _,
    _('hr_backend.leaves.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('hr_backend.leaves.title')}
        actions={collectionActions(_, frame)}
        controls={islands.controls}
        body={islands.body}
        footer={islands.footer}
      />
      <HrHelp id="hr-leaves-help" guide={leaveGuide} lang={lang} />
    </>,
    hrFrame(frame, lang),
  )
}
