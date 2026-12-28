import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import type { Req } from '../../backend/screen.ts'
import { readForm, seeOther } from '../../backend/forms.ts'
import { crossSite, withQuery } from './page-route.ts'
import { inScope } from '../../../ui/scope.ts'

/** Whether the address asks for the create form over the list. */
export const createOpen = (url: URL): boolean => url.searchParams.get('create') === '1'

type Create = {
  collection: string
  /** The function that writes the record. */
  save: string
  values: (form: Record<string, string>) => Record<string, unknown>
  /** Where a saved record leads; its list by default. */
  saved?: (id: string) => string
}

/** Answer a create form sent natively: the list again, or the form with what was refused. */
export const createRecord = async (ctx: ServeContext, url: URL, req: Req, create: Create) => {
  if (crossSite(req)) return text('Forbidden', { status: 403 })
  const id = randomUUID()
  const result = await ctx.call(create.save, { id, ...create.values(await readForm(req)) }, url, req)
  return (result as { ok?: boolean }).ok
    ? seeOther(inScope(url, create.saved?.(id) ?? create.collection))
    : seeOther(withQuery(url, create.collection, 'create=1&invalid=1'))
}

/** `<collection>/new`: a link opens the form over the list, and the form posts here. */
export const createRoute =
  (
    create: Create,
    opened: (url: URL) => string = (url) => withQuery(url, create.collection, 'create=1'),
  ): RouteEntry =>
  (ctx): Route =>
  async (url, req) => {
    if (req.method === 'POST') return createRecord(ctx, url, req, create)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    return seeOther(opened(url))
  }
