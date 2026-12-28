// Server half of an Accounting page the client can open: the route's permission-checked data
// answers either the document or the client view (../backend/client-page.ts).
import { json, KetError, text } from '@faifoapp/ketjs'
import type { Route, RouteResult, ServeContext } from '@faifoapp/ketjs'
import type { ClientPageView } from '../../ui/client-page.ts'
import { inScope } from '../../ui/scope.ts'
import { adminClientPage } from '../backend/client-page.ts'
import { rowListTarget } from '../backend/row-list-read.ts'
import type { ScreenOptions } from '../backend/screen.ts'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { accountingScreenHelp } from './screens/help.tsx'

export type Req = Parameters<Route>[1]

/**
 * Every accounting screen lights Accounting on the rail and carries its own guide in the content
 * slot, so the guide follows navigation. `words` names the message prefixes the view reads besides
 * this module's own; `help` is the guide of a screen another module draws here.
 */
export const accountingClientPage = <Data>(
  ctx: ServeContext,
  url: URL,
  req: Req,
  options: ScreenOptions & {
    prepare: Parameters<typeof adminClientPage<Data>>[3]['prepare']
    view: ClientPageView<Data>
    words?: readonly string[]
    help?: JSXChild
  },
) =>
  adminClientPage<Data>(ctx, url, req, {
    app: 'accounting',
    ...options,
    titleOf: (data) => {
      const { title } = data as { title?: unknown }
      return typeof title === 'string' ? title : undefined
    },
    words: options.words ?? ['account_backend.'],
    extras: {
      ...options.extras,
      'screen.help': options.help ?? accountingScreenHelp(url, ctx.localeOf(url, req)) ?? undefined,
    },
  })

/** The working company's currency, which every amount without its own currency is in. */
export const companyCurrency = async (ctx: ServeContext, url: URL, req: Req): Promise<unknown> => {
  const [scope, companies] = await Promise.all([
    ctx.scopeOf(url, req),
    ctx.call('company.listCompanies', {}, url, req) as Promise<Array<Record<string, unknown>>>,
  ])
  return companies.find((company) => company.id === scope.company)?.currency
}

/**
 * The way from a record back to the list it was opened from: the list as it was searched, at the
 * record's row, or the plain list when the address names no other. `keep` carries it to an address
 * of the same record, so an answered question or a saved form does not lose it.
 */
export const listReturn = (url: URL, list: string, id?: string) => {
  const asked = url.searchParams.get('returnTo')
  const from = rowListTarget(url, asked, list)
  const row = id === undefined ? '' : `#row=${encodeURIComponent(id)}`
  return {
    href: from ? `${from.pathname}${from.search}${row}` : inScope(url, list),
    returnTo: from ? asked : null,
    keep: (href: string): string => {
      const target = new URL(href, url)
      if (from && asked) target.searchParams.set('returnTo', asked)
      return `${target.pathname}${target.search}`
    },
  }
}

/** Refuses a write another site sent, or a record's context the viewer may not read. */
export const forbidden = () => text('Forbidden', { status: 403 })

/** Refuses a whole page as its function would, so a person reads the product's page rather than a bare word. */
export const requireFunction = async (ctx: ServeContext, fn: string, url: URL, req: Req): Promise<void> => {
  if (await ctx.allows(fn, url, req)) return
  throw new KetError({
    code: 'E_FN_NOT_PERMITTED',
    module: 'account_backend',
    message: `this caller may not call "${fn}"`,
    hint: 'grant a role that includes it',
  })
}

/** A record's context with the words its modal reads; anything else stays out of the answer. */
export const recordContextAnswer = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  data: unknown,
  words: readonly string[],
): Promise<RouteResult> => {
  const messages = (await ctx.live(req)).messages?.[ctx.localeOf(url, req)] ?? {}
  const prefixes = ['recordModal.', 'backend.validation.', 'backend.relation.', ...words]
  const answer = json({
    data,
    messages: Object.fromEntries(
      Object.entries(messages).filter(([key]) => prefixes.some((prefix) => key.startsWith(prefix))),
    ),
  })
  return { ...answer, headers: { ...answer.headers, 'cache-control': 'private, no-store' } }
}
