// The folio's two reads: the page itself, and the record the open page reads again after a command.
import { json, text, type Route, type ServeContext } from '@faifoapp/ketjs'
import { hospitalityRecordPage } from '../hospitality-admin-page.tsx'
import { readFolio } from './read.ts'

type Folio = NonNullable<Awaited<ReturnType<typeof readFolio>>>

const folioRead =
  (answer: (ctx: ServeContext, url: URL, req: Parameters<Route>[1], folio: Folio) => ReturnType<Route>) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('hospitality_core.getFolioWorkspace', url, req)))
      return text('Forbidden', { status: 403 })
    const folio = await readFolio(ctx, url, req, params.id)
    return folio ? answer(ctx, url, req, folio) : text('Not found', { status: 404 })
  }

export const folioContextRoute = folioRead((_ctx, _url, _req, folio) => json(folio))

export const folioPageRoute = folioRead(async (ctx, url, req, folio) => {
  const { record, backHref } = folio.data
  const title = ctx.translate(ctx.localeOf(url, req))('hospitality_core.folio.detail.title', {
    code: String(record.code),
  })
  const island = await ctx.joint(url, req, 'hospitality_core:folio.page', {
    id: String(record.id),
    title,
    loading: folio.messages['recordModal.loading'],
    back: backHref,
    width: 'wide',
    dialog: url.searchParams.get('dialog') ?? url.searchParams.get('finance') ?? '',
    envelope: folio,
  })
  return hospitalityRecordPage(ctx, url, req, { title, island })
})
