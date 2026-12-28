import { catalogAddress } from '../shared/catalog-address.ts'
import { TEAM_PATH } from './paths.ts'

export const teamAddress = catalogAddress(TEAM_PATH, ['q', 'status', 'sort', 'dir'])
export const teamQuery = teamAddress.query
export const teamHref = teamAddress.href
