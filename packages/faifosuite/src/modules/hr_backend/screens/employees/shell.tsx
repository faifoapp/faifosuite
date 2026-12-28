import type { Translator } from '@faifoapp/ketjs'
import { collectionActions, LinkButton, ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { HrHelp, hrFrame } from '../shared/help.tsx'
import { employeeGuide } from './help-content.ts'

export type EmployeesPageData = { list: RowListProps; createHref: string | null }

/** The employees list, drawn by the server on a direct visit and by the client inside a warm shell. */
export const employeesPageView = (_: Translator, frame: Frame, data: EmployeesPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const islands = rowListIslands(data.list)
  return shell(
    _,
    _('hr_backend.employees.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('hr_backend.employees.title')}
        headerActions={
          data.createHref ? (
            <LinkButton label={_('hr_backend.employees.create')} href={data.createHref} variant="primary" />
          ) : undefined
        }
        actions={collectionActions(_, frame)}
        controls={islands.controls}
        body={islands.body}
        footer={islands.footer}
      />
      <HrHelp id="hr-employees-help" guide={employeeGuide} lang={lang} />
    </>,
    hrFrame(frame, lang),
  )
}
