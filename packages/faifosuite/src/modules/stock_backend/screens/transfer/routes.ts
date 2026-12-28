import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { backendPage } from '../../../../ui/index.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { PICKING_PRINTS } from '../../../stock/reports.ts'
import { localizeGeneratedRecords } from '../../generated-names.ts'
import { stockRecordBack } from '../../record-navigation.ts'
import { recordPageRoute } from '../page-route.ts'
import { TRANSFERS_PATH, transferHref } from '../transfers/paths.ts'
import { transferContext } from './context.ts'
import { transferPageView } from './page.tsx'
import { transferPreview } from './preview.ts'
import { TransferPrint } from './print.tsx'

/** A printed copy, a page of its own printed with the browser; `?values=1` asks for the copy with values. */
const transferPrint =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return text('GET', { status: 405 })
    const lang = ctx.localeOf(url, req)
    const _ = ctx.translate(lang)
    const valued = url.searchParams.get('values') === '1'
    const back = transferHref(url, params.id!)
    // The picking's kind picks the voucher; a source refuses a picking of another kind, so trying each
    // allowed one finds the copy without reading the picking twice.
    let data: AnyRow | null = null
    for (const prints of Object.values(PICKING_PRINTS)) {
      const source = valued ? prints.valued.source : prints.plain.source
      if (!(await ctx.allows(source, url, req))) continue
      data = (await ctx.call(source, { id: params.id }, url, req)) as AnyRow | null
      if (data) break
    }
    if (!data) return text(_('stock_backend.print.missing'), { status: 404 })
    // The copy names the warehouse's own places in the reader's language, as every stock screen does.
    const [source, destination] = localizeGeneratedRecords(
      _,
      [data.source as AnyRow, data.destination as AnyRow],
      'location',
    )
    data = { ...data, source, destination }
    return backendPage(ctx, req, {
      lang,
      title: `${_(String((data.voucher as AnyRow).title))} ${String(data.name)}`,
      body: TransferPrint({ _, data, back }),
    })
  }

export const transferRoutes = {
  [`${TRANSFERS_PATH}/{id}/print`]: transferPrint,
  // The only way a transfer opens: the list, its create button and every link lead here.
  [`${TRANSFERS_PATH}/{id}`]: recordPageRoute(transferPageView, {
    words: ['stock_backend.transfer.'],
    active: TRANSFERS_PATH,
    load: async (ctx, url, req, id, _) => {
      const creating = id === 'new'
      if (!(await ctx.allows(creating ? 'stock.createPicking' : 'stock.getPicking', url, req)))
        return 'forbidden'
      const picking = creating
        ? null
        : ((await ctx.call('stock.getPicking', { id }, url, req)) as AnyRow | null)
      if (!creating && !picking) return 'missing'
      return {
        title: picking ? String(picking.name) : _('stock_backend.transfer.create.title'),
        joint: 'stock_backend:transfer.page',
        props: {
          id,
          href: `${url.pathname}${url.search}`,
          back: stockRecordBack(url, TRANSFERS_PATH),
          ...(picking ? { preview: await transferPreview(ctx, url, req, picking) } : {}),
          // Saved transfers are wide for their grids, so loading does not shift the page.
          width: creating ? 'default' : 'wide',
        },
      }
    },
  }),
  '/admin/stock/transfer/{id}/context': transferContext,
}
