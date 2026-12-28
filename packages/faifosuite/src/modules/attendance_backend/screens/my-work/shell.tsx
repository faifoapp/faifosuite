import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import { Notice, Stack } from 'faifo-design'
import { shell, WorkspacePage, type Frame } from '../../../../ui/page-kit.ts'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { HrHelp, hrFrame } from '../../../hr_backend/screens/shared/help.tsx'
import { myWorkGuide } from './help-content.ts'
import { myWorkPanelIsland } from './island.ts'

export type MyWorkPageData = { result: string | null; panel: RecordPageIslandProps }

/** The employee's own page: what a posted form did, then their work. */
export const myWorkPageView = (_: Translator, frame: Frame, data: MyWorkPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _('attendance_backend.my.title')
  return shell(
    _,
    title,
    <>
      <WorkspacePage
        variant="operational"
        frame={frame}
        title={title}
        body={
          <Stack
            items={[
              ...(data.result
                ? [
                    <Notice
                      title={_('attendance_backend.result.title')}
                      message={data.result}
                      tone="positive"
                    />,
                  ]
                : []),
              html`${trustedMarkup(renderIsland('attendance.my-work-panel', (props) => myWorkPanelIsland.view!(props as unknown as RecordPageIslandProps), data.panel))}`,
            ]}
          />
        }
      />
      <HrHelp id="attendance-my-work-help" guide={myWorkGuide} lang={lang} />
    </>,
    hrFrame(frame, lang),
  )
}
