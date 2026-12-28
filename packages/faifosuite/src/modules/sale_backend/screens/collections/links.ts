// The links of the collections workspace. Isomorphic: the server builds the header's, the island the rest.

import { inScope } from '../../../../ui/scope.ts'
import { COLLECTION_CARRIED, COLLECTION_PATH } from './paths.ts'
import type { CollectionAction } from './forms.ts'
import type { CollectionLinks } from './types.ts'

const str = (value: unknown) => String(value ?? '')

type Scope = Pick<CollectionLinks, 'scope'>

/** A path in the workspace's scope, whether or not it already has a query. */
const scopedPath = ({ scope }: Scope, path: string): string =>
  inScope(new URL(scope, 'http://ket.local'), path)

/** The page of one action: the row's own ids first, then the ones the workspace address has. */
export function actionHref(
  links: Pick<CollectionLinks, 'scope' | 'inherited'>,
  action: CollectionAction,
  row: Record<string, unknown> = {},
): string {
  const target = new URL(`${COLLECTION_PATH}/${action}`, 'http://ket.local')
  for (const key of COLLECTION_CARRIED) {
    const value = row[key] || links.inherited[key]
    if (value) target.searchParams.set(key, str(value))
  }
  return scopedPath(links, `${target.pathname}${target.search}`)
}

/** The proof page of one collection. */
export const proofHref = (links: Scope, id: unknown) =>
  scopedPath(links, `${COLLECTION_PATH}/${encodeURIComponent(str(id))}/proof`)

/** The sales order a collection belongs to. */
export const orderHref = (links: Scope, id: unknown) =>
  scopedPath(links, `/admin/sales/orders/${encodeURIComponent(str(id))}`)
