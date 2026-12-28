import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { moduleFrameWords } from '../../../backend/frame-words.ts'
import { frameWords } from '../../frame-words.ts'
import { EMPLOYEE_BAR, employeeListProps } from './list.ts'
import type { EmployeesPageData } from './shell.tsx'

/** The employees page while the client waits for it: no permission is known, so it offers no action. */
export const employeesFrame: ClientPageFrameOf<EmployeesPageData> = {
  words: moduleFrameWords('hr_backend', frameWords),
  data: (_, url, last) => ({
    list: rowListFrame(
      employeeListProps(_, {
        href: frameHref(url),
        read: '',
        controls: {
          kind: 'bar',
          config: rowListFrameBar(_, EMPLOYEE_BAR, _('hr_backend.search.employees'), url),
        },
        createHref: null,
      }),
      last?.list,
    ),
    createHref: null,
  }),
}
