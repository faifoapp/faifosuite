import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { renderIsland } from '@faifoapp/ketjs-view'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { defineRecordPageIsland } from '../../../../ui/record-islands.tsx'
import { LIST_PATH, recordBack } from '../pricelists/query.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { pricelistPageView } from './shell.tsx'
import { PRICING_WORDS } from '../../words.ts'

export const pricelistPageIsland = defineRecordPageIsland({
  kind: 'pricing.pricelist',
  client: 'pricelist-page.mjs',
  export: 'pricelistPage',
})
export const pricelistPageRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (
      !(await ctx.allows('pricing.listPricelists', url, req)) ||
      !(await ctx.allows('pricing.listPricelistItems', url, req))
    )
      return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'pricing_backend.title',
      active: LIST_PATH,
      view: pricelistPageView,
      words: PRICING_WORDS,
      prepare: (_) => ({
        island: renderIsland(
          'pricing.pricelist-page',
          (props) => pricelistPageIsland.view!(props as unknown as RecordPageIslandProps),
          {
            id: params.id,
            title: _('pricing_backend.detail.settings'),
            loading: _('backend.relation.loading'),
            back: recordBack(url),
            width: 'wide',
            // The record's name replaces the last step once it is read.
            trail: [
              { href: recordBack(url), label: _('pricing_backend.title') },
              { label: _('pricing_backend.detail.settings') },
            ],
            dialog: url.searchParams.get('dialog'),
          },
        ),
      }),
    })
  }
