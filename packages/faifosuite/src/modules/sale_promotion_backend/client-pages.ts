import { clientPageDownload, clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { downloads } from './client-downloads.ts'
import { LIST_PATH } from './screens/list/shared.ts'
import { promotionsScreen } from './screens/list/shell.tsx'
import { promotionRecordScreen } from './screens/record/shell.tsx'

export const promotionClientPages = clientPages([
  clientPageRoute(LIST_PATH, promotionsScreen),
  ...downloads.map(clientPageDownload),
  clientPageRoute(`${LIST_PATH}/{id}`, promotionRecordScreen),
  clientPageRoute(`${LIST_PATH}/{id}/cards`, promotionsScreen),
])
