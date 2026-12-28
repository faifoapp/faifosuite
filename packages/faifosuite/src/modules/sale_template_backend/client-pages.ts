import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { LIST_PATH } from './screens/list/shared.ts'
import { templatesScreen } from './screens/list/shell.tsx'
import { templateRecordScreen } from './screens/record/shell.tsx'

export const templateClientPages = clientPages([
  clientPageRoute(LIST_PATH, templatesScreen),
  clientPageRoute(`${LIST_PATH}/{id}`, templateRecordScreen),
])
