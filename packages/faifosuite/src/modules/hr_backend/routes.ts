import type { RouteEntry } from '@faifoapp/ketjs'
import { employeeRoutes } from './screens/employees/routes.ts'
import { leaveRoutes } from './screens/leaves/routes.ts'
import { rosterRoutes } from './screens/roster/routes.ts'

export const routes: Record<string, RouteEntry> = { ...employeeRoutes, ...rosterRoutes, ...leaveRoutes }
