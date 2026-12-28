// The import, tag and leaderboard screens as client pages: a link between them asks for data, not for a
// document or a fragment. What the browser downloads or posts under the same paths stays out.
import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import {
  BATCHES_PATH,
  COLLECTION_PATH,
  COMMAND_PATH,
  LEADERBOARD_PATH,
  TAGGED_PATH,
  TAGS_PATH,
  WIZARD_PATH,
} from './import/model.ts'
import { batchScreen } from './screens/import-batch/page.tsx'
import { batchesScreen } from './screens/import-batches/page.tsx'
import { wizardScreen } from './screens/import-wizard/page.tsx'
import { leaderboardScreen } from './screens/leaderboard/page.tsx'
import { taggedScreen } from './screens/tagged-records/page.tsx'
import { tagsScreen } from './screens/tags/page.tsx'

export const crmImportClientPages = clientPages([
  clientPageRoute(BATCHES_PATH, batchesScreen),
  clientPageRoute(WIZARD_PATH, wizardScreen),
  clientPageRoute(`${BATCHES_PATH}/{id}`, batchScreen, {
    except: [WIZARD_PATH, COMMAND_PATH, COLLECTION_PATH],
  }),
  clientPageRoute(TAGS_PATH, tagsScreen),
  clientPageRoute(TAGGED_PATH, taggedScreen),
  clientPageRoute(LEADERBOARD_PATH, leaderboardScreen),
])
