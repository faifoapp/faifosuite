import { copyScope, inScope } from '../../ui/scope.ts'

const origin = 'http://pos.local'

export const ORDERS_PATH = '/admin/pos/orders'
export const SESSIONS_PATH = '/admin/pos/sessions'
/** A register has no list of its own: only one register is served, at this address. */
export const registerPath = (id: string) => `/admin/pos/register/${id}`
export const CONFIGS_PATH = '/admin/pos/configurations'
export const METHODS_PATH = '/admin/pos/payment-methods'
export const OVERVIEW_PATH = '/admin/pos'
/** The one route every record command of the module is sent to (`commands.ts`). */
export const COMMAND_PATH = '/admin/pos/command'

export type PosCollection =
  | typeof ORDERS_PATH
  | typeof SESSIONS_PATH
  | typeof CONFIGS_PATH
  | typeof METHODS_PATH

const localPath = (url: URL): string => url.pathname + url.search

/** A path in the language, companies and branches `source` shows. */
export const posScopedHref = (path: string, source: URL): string => inScope(source, path)

export const posScopeQuery = (source: URL): string => copyScope(source, new URL('/', origin)).search

const isRecord = (path: string, collection: string): boolean =>
  path.startsWith(collection + '/') && /^[^/]+$/u.test(path.slice(collection.length + 1))

/** An order is also opened from a shift and from its register, which then are its way back. */
const canReturnTo = (collection: PosCollection, path: string): boolean =>
  path === collection ||
  (collection === ORDERS_PATH &&
    (isRecord(path, SESSIONS_PATH) || /^\/admin\/pos\/register\/[^/]+$/u.test(path)))

export const posRecordHref = (collection: PosCollection, id: unknown, source?: URL): string => {
  const path = `${collection}/${encodeURIComponent(String(id))}`
  if (!source) return path
  const url = copyScope(source, new URL(path, origin))
  if (canReturnTo(collection, source.pathname)) url.searchParams.set('returnTo', localPath(source))
  return localPath(url)
}

export const posRecordBack = (collection: PosCollection, source: URL): string => {
  const raw = source.searchParams.get('returnTo')
  if (raw?.startsWith('/admin/pos/')) {
    const target = new URL(raw, origin)
    if (target.origin === origin && canReturnTo(collection, target.pathname))
      return localPath(copyScope(source, target)) + target.hash
  }
  return posScopedHref(collection, source)
}
