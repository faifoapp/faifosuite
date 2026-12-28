import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import { EmptyState, Stack } from 'faifo-design'
import { shell, WorkspacePage, type Frame } from '../../../../ui/page-kit.ts'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { HrHelp, hrFrame } from '../shared/help.tsx'
import { WeekPicker, type WeekPickerProps } from './components/week-picker.tsx'
import { rosterGuide } from './help-content.ts'
import { rosterPanelIsland } from './island.ts'

export type RosterPageData = { picker: WeekPickerProps; panel: RecordPageIslandProps | null }

/** The roster workspace: the branch and week chosen above, that week's roster read below. */
export const rosterPageView = (_: Translator, frame: Frame, data: RosterPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _('hr_backend.roster.title')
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
              <WeekPicker {...data.picker} translator={_} />,
              data.panel ? (
                html`${trustedMarkup(renderIsland('hr.roster-panel', (props) => rosterPanelIsland.view!(props as unknown as RecordPageIslandProps), data.panel))}`
              ) : (
                <EmptyState title={_('hr_backend.empty.roster')} message={_('hr_backend.empty.rosterHint')} />
              ),
            ]}
          />
        }
      />
      <HrHelp id="hr-roster-help" guide={rosterGuide} lang={lang} />
    </>,
    hrFrame(frame, lang),
  )
}
