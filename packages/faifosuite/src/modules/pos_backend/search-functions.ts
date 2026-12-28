import type { FnSpec } from '@faifoapp/ketjs'
import { listSearchFilterFunctions } from '../backend/search-filter-state.ts'
import { CONFIGS_PATH, METHODS_PATH, ORDERS_PATH, SESSIONS_PATH } from './navigation.ts'
import { posConfigurationListSearch } from './screens/configurations/spec.ts'
import { posOrderListSearch } from './screens/orders/spec.ts'
import { posMethodListSearch } from './screens/payment-methods/spec.ts'
import { posSessionListSearch } from './screens/sessions/spec.ts'

/** The search bar's functions, shared by every list of the module. */
export const searchFilterFunctions: Record<string, FnSpec> = listSearchFilterFunctions([
  { key: posOrderListSearch.key, path: ORDERS_PATH, spec: () => posOrderListSearch },
  { key: posSessionListSearch.key, path: SESSIONS_PATH, spec: () => posSessionListSearch },
  { key: posConfigurationListSearch.key, path: CONFIGS_PATH, spec: () => posConfigurationListSearch },
  { key: posMethodListSearch.key, path: METHODS_PATH, spec: () => posMethodListSearch },
])
