// Every route of the import, tag and leaderboard screens; each screen's folder answers its own.
import type { RouteEntry } from '@faifoapp/ketjs'
import { rowListReadRoute } from '../backend/row-list-islands.ts'
import { commandRoute } from './import/command.ts'
import { importListRead } from './list/read.ts'
import { batchList } from './screens/import-batches/read.ts'
import { batchesRoute } from './screens/import-batches/routes.ts'
import { batchCommands } from './screens/import-batch/form.ts'
import { batchExportRoute, batchRoute, batchStatusRoute } from './screens/import-batch/routes.ts'
import { wizardCommands } from './screens/import-wizard/form.ts'
import { wizardRoute } from './screens/import-wizard/routes.ts'
import { leaderboardList } from './screens/leaderboard/read.ts'
import { leaderboardRoute } from './screens/leaderboard/routes.ts'
import { taggedCommands } from './screens/tagged-records/form.ts'
import { taggedList } from './screens/tagged-records/read.ts'
import { taggedRoute } from './screens/tagged-records/routes.ts'
import { tagCommands } from './screens/tags/form.ts'
import { tagList } from './screens/tags/read.ts'
import { tagsRoute } from './screens/tags/routes.ts'

export const importRoutes: Record<string, RouteEntry> = {
  '/admin/crm/imports': batchesRoute,
  '/admin/crm/imports/new': wizardRoute,
  '/admin/crm/imports/command': commandRoute({
    ...wizardCommands,
    ...batchCommands,
    ...tagCommands,
    ...taggedCommands,
  }),
  '/admin/crm/imports/collection': rowListReadRoute(
    importListRead([batchList, tagList, taggedList, leaderboardList]),
  ),
  '/admin/crm/imports/{id}/status': batchStatusRoute,
  '/admin/crm/imports/{id}/export': batchExportRoute,
  '/admin/crm/imports/{id}': batchRoute,
  '/admin/crm/tags': tagsRoute,
  '/admin/crm/tagged-records': taggedRoute,
  '/admin/crm/leaderboard': leaderboardRoute,
}
