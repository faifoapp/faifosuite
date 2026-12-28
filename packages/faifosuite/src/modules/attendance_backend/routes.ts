import type { RouteEntry } from '@faifoapp/ketjs'
import { credentialRoutes } from './screens/credentials/routes.ts'
import { kioskRoutes } from './screens/kiosk/routes.ts'
import { myWorkRoutes } from './screens/my-work/routes.ts'
import { periodRoutes } from './screens/period/routes.ts'

export const routes: Record<string, RouteEntry> = {
  ...myWorkRoutes,
  ...kioskRoutes,
  ...periodRoutes,
  ...credentialRoutes,
}
