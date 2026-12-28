import { catalogAddress } from '../shared/catalog-address.ts'
import { TAG_PATH } from './paths.ts'

export const tagAddress = catalogAddress(TAG_PATH, ['q', 'status', 'sort', 'dir'])
export const tagQuery = tagAddress.query
export const tagHref = tagAddress.href
