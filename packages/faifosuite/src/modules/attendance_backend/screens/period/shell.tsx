import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import { RecordForm, Stack, Surface } from 'faifo-design'
import { shell, WorkspacePage, type Frame } from '../../../../ui/page-kit.ts'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { HrHelp, hrFrame } from '../../../hr_backend/screens/shared/help.tsx'
import { periodGuide } from './help-content.ts'
import { periodPanelIsland } from './island.ts'
import { PERIOD_PATH } from './paths.ts'

export type PeriodPageData = {
  month: string
  /** Why the asked month shows no sheet. */
  error: string | null
  /** Language and scope of the shown page, kept by the GET form. */
  scope: Record<string, string>
  panel: RecordPageIslandProps | null
}

/** The monthly attendance workspace: the month chosen above, its sheet below. */
export const periodPageView = (_: Translator, frame: Frame, data: PeriodPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _('attendance_backend.admin.title')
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
              <Surface
                body={
                  <RecordForm
                    id="attendance-period-picker"
                    action={PERIOD_PATH}
                    method="get"
                    applyOnInput
                    columns={3}
                    hidden={data.scope}
                    submitLabel={_('attendance_backend.action.openPeriod')}
                    fields={[
                      {
                        id: 'attendance-period-month',
                        name: 'month',
                        label: _('attendance_backend.field.month'),
                        type: 'month',
                        required: true,
                        value: data.month,
                        error: data.error,
                      },
                    ]}
                  />
                }
              />,
              ...(data.panel
                ? [
                    html`${trustedMarkup(renderIsland('attendance.period-panel', (props) => periodPanelIsland.view!(props as unknown as RecordPageIslandProps), data.panel))}`,
                  ]
                : []),
            ]}
          />
        }
      />
      <HrHelp id="attendance-period-help" guide={periodGuide} lang={lang} />
    </>,
    hrFrame(frame, lang),
  )
}
