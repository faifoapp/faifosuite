import type { ServeContext } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { CUSTOMER_INVOICES_PATH, PAYMENTS_PATH, VENDOR_BILLS_PATH } from '../document-list/paths.ts'
import type { Request } from '../document-list/types.ts'

export type MoveRouteFamily = 'entry' | 'customer' | 'vendor'

const ENTRIES_PATH = '/admin/accounting/entries'

export const MOVE_LISTS: Record<MoveRouteFamily, string> = {
  entry: ENTRIES_PATH,
  customer: CUSTOMER_INVOICES_PATH,
  vendor: VENDOR_BILLS_PATH,
}

/** This module's lists that open a document, and what reading each one takes. */
const RETURN_LISTS: Record<string, string> = {
  [ENTRIES_PATH]: 'account.listMoves',
  [CUSTOMER_INVOICES_PATH]: 'account.listMoves',
  [VENDOR_BILLS_PATH]: 'account.listMoves',
  [PAYMENTS_PATH]: 'account.listPayments',
}

/**
 * What reading the list at `path` takes: this module's own, or one another module puts in the Accounting
 * menu (e-invoices open the ledger's invoice). Any other address is no way back.
 */
const returnNeeds = async (ctx: ServeContext, req: Request, path: string): Promise<string | null> => {
  if (Object.hasOwn(RETURN_LISTS, path)) return RETURN_LISTS[path]!
  const menus = (await ctx.live(req)).menus ?? {}
  const entry = Object.values(menus).find((menu) => menu.path === path)
  let parent = entry?.parent
  for (let depth = 0; parent && parent !== 'accounting' && depth < 8; depth++) parent = menus[parent]?.parent
  return (parent === 'accounting' && entry?.needs) || null
}

/** The address `returnTo` names, with its filters, when it is a screen here; `moveReturn` decides on it. */
const askedReturn = (url: URL): URL | null => {
  const raw = url.searchParams.get('returnTo')
  if (!raw?.startsWith('/admin/') || !URL.canParse(raw, url)) return null
  const target = new URL(raw, url)
  return target.origin === url.origin && target.pathname.startsWith('/admin/') ? target : null
}

/** This document again in the same scope, still knowing the list it was opened from. */
export const moveHref = (url: URL, path = url.pathname): string => {
  const target = new URL(inScope(url, path), url)
  const back = askedReturn(url)
  if (back) target.searchParams.set('returnTo', `${back.pathname}${back.search}${back.hash}`)
  return `${target.pathname}${target.search}`
}

/** The way back to the list: the one it was opened from, or its own; null when the reader may open neither. */
export const moveReturn = async (
  ctx: ServeContext,
  url: URL,
  req: Request,
  family: MoveRouteFamily,
): Promise<string | null> => {
  const asked = askedReturn(url)
  const needs = asked && (await returnNeeds(ctx, req, asked.pathname))
  if (asked && needs && (await ctx.allows(needs, url, req)))
    return `${asked.pathname}${asked.search}${asked.hash}`
  const own = MOVE_LISTS[family]
  return (await ctx.allows(RETURN_LISTS[own]!, url, req)) ? inScope(url, own) : null
}
