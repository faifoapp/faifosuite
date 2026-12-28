import type { RouteEntry } from '@faifoapp/ketjs'
import { identityRoutes } from './screens/identities/routes.ts'
import { linkRoutes } from './screens/link/routes.ts'
import { providerRoutes } from './screens/providers/routes.ts'

export const routes: Record<string, RouteEntry> = {
  ...providerRoutes,
  ...identityRoutes,
  ...linkRoutes,
}
