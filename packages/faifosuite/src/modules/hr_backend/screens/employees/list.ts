import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import { employeeColumns } from './components/columns.ts'
import { EMPLOYEE_KIND, EMPLOYEES_MARKER } from './paths.ts'

export const EMPLOYEE_BAR = 'hr-employee-filter'

/** The employees list, for the page and for the frame shown before it answers. */
export const employeeListProps = (
  _: Translator,
  options: Pick<RowListProps, 'href' | 'read' | 'controls' | 'createHref'>,
): RowListProps => ({
  ...options,
  marker: EMPLOYEES_MARKER,
  lang: _.locale === 'en' ? 'en' : 'vi',
  columns: employeeColumns(_),
  labels: rowListLabels(_, {
    empty: _('hr_backend.empty.employees'),
    emptyHint: _('hr_backend.empty.employeesHint'),
    announce: _('hr_backend.employees.announce'),
    announceNone: _('hr_backend.empty.employees'),
    ...(options.createHref ? { create: _('hr_backend.employees.create') } : {}),
  }),
  open: { kind: 'record', record: EMPLOYEE_KIND },
  chooseColumns: true,
})
