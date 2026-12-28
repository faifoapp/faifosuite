import { text, type Route, type ServeContext } from '@faifoapp/ketjs'
import { renderIsland } from '@faifoapp/ketjs-view'
import { defineRecordPageIsland, type RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readVendorPricelist } from './context.ts'
import { vendorPriceBack, vendorPriceCollection } from '../../vendor-price-navigation.ts'
import { purchaseTrail } from '../../order-navigation.ts'
import { PURCHASE_WORDS } from '../../words.ts'
import { vendorPricePageView } from './shell.tsx'

export const vendorPricelistIsland = defineRecordPageIsland({
  kind: 'purchase.vendorPrice',
  client: 'vendor-pricelist-page.mjs',
  export: 'vendorPricelistPage',
})

export const vendorPricelistPageRoute = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
) => {
  const result = await readVendorPricelist(ctx, url, req, id)
  if (result.status !== 200)
    return text(result.status === 403 ? 'Forbidden' : 'Not found', { status: result.status })
  const { envelope } = result
  const _ = ctx.translate(ctx.localeOf(url, req))
  const title = _(
    id === 'new' ? 'purchase_backend.action.addVendorPrice' : 'purchase_backend.pricelists.record',
  )
  const back = vendorPriceBack(url)
  return adminClientPage(ctx, url, req, {
    title,
    translate: false,
    active: vendorPriceCollection,
    view: vendorPricePageView,
    words: PURCHASE_WORDS,
    prepare: () => ({
      title,
      invalid: url.searchParams.get('invalid'),
      setup: id === 'new' ? envelope.data.setup : null,
      island: renderIsland(
        'purchase.vendor-price-page',
        (props) => vendorPricelistIsland.view!(props as unknown as RecordPageIslandProps),
        {
          id,
          title,
          loading: _('backend.relation.loading'),
          back,
          width: 'wide',
          trail: purchaseTrail(back, title, envelope.data.lang),
          envelope,
        },
      ),
    }),
  })
}
