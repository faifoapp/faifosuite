import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { expensesFrame } from './screens/list/frame.ts'
import { LIST_PATH } from './screens/list/shared.ts'
import { expensesScreen } from './screens/list/shell.tsx'
import { expenseRecordFrame, expenseSettingsFrame } from './screens/record-frame.ts'
import { expenseRecordScreen, expenseSettingsPageView } from './screens/shell.tsx'

export const expenseClientPages = clientPages([
  clientPageRoute(LIST_PATH, expensesScreen, { frame: expensesFrame }),
  clientPageRoute(`${LIST_PATH}/{id}`, expenseRecordScreen, { frame: expenseRecordFrame }),
  clientPageRoute('/admin/sales/expense-settings', expenseSettingsPageView, { frame: expenseSettingsFrame }),
])
