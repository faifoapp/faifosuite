import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { employeesFrame } from './screens/employees/frame.ts'
import { EMPLOYEES_PATH } from './screens/employees/paths.ts'
import { employeesPageView } from './screens/employees/shell.tsx'
import { leavesFrame } from './screens/leaves/frame.ts'
import { LEAVES_PATH } from './screens/leaves/paths.ts'
import { leavesPageView } from './screens/leaves/shell.tsx'
import { rosterFrame } from './screens/roster/frame.ts'
import { ROSTER_PATH } from './screens/roster/paths.ts'
import { rosterPageView } from './screens/roster/shell.tsx'

export const hrClientPages = clientPages(
  [
    clientPageRoute(EMPLOYEES_PATH, employeesPageView, { frame: employeesFrame }),
    clientPageRoute(LEAVES_PATH, leavesPageView, { frame: leavesFrame }),
    clientPageRoute(ROSTER_PATH, rosterPageView, { frame: rosterFrame }),
  ],
  'data-hr-pages-ready',
)
