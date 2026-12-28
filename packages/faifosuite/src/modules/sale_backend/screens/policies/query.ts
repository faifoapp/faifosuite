import { catalogAddress } from '../shared/catalog-address.ts'
import { POLICY_PATH } from './paths.ts'

export const policyAddress = catalogAddress(POLICY_PATH, ['q', 'setting', 'dir'])
export const policyQuery = policyAddress.query
export const policyHref = policyAddress.href
