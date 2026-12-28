import { purchaseTrail } from '../../order-navigation.ts'
import { formIssueMessages } from '../../../backend/forms.ts'
import { json, text, type Route, type Row, type ServeContext } from '@faifoapp/ketjs'
import { renderIsland } from '@faifoapp/ketjs-view'
import { defineRecordPageIsland, type RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { PURCHASE_WORDS } from '../../words.ts'
import { OVERVIEW_PATH } from '../overview/paths.ts'
import { CONFIGURATION_PATH } from './paths.ts'
import { purchaseConfigurationPageView } from './shell.tsx'

/** The company's purchasing settings, behind the rail's gear beside the Sales and Stock settings. */
export const purchaseConfigurationIsland = defineRecordPageIsland({
  kind: 'purchase.configuration',
  client: 'purchase-configuration-page.mjs',
  export: 'purchaseConfigurationPage',
})

export const purchaseConfigurationContext =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('purchase.getConfiguration', url, req))) return text('Forbidden', { status: 403 })
    const record = (await ctx.call('purchase.getConfiguration', {}, url, req)) as Row
    const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
    const manifest = await ctx.live(req)
    return json({
      data: { record, lang, save: await ctx.allows('purchase.saveConfiguration', url, req) },
      messages: {
        ...Object.fromEntries(
          Object.entries(manifest.messages?.[lang] ?? {}).filter(
            ([key]) => key.startsWith('purchase_backend.') || key.startsWith('purchase.'),
          ),
        ),
        ...formIssueMessages(manifest, lang),
        ...USER_RECORD_LABELS[lang],
      },
    })
  }

export const purchaseConfigurationRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('purchase.getConfiguration', url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'purchase_backend.configuration.title',
      active: CONFIGURATION_PATH,
      view: purchaseConfigurationPageView,
      words: PURCHASE_WORDS,
      prepare: (_) => ({
        island: renderIsland(
          'purchase.configuration-page',
          (props) => purchaseConfigurationIsland.view!(props as unknown as RecordPageIslandProps),
          {
            id: 'purchase',
            title: _('purchase_backend.configuration.title'),
            loading: _('backend.relation.loading'),
            back: inScope(url, OVERVIEW_PATH),
            width: 'wide',
            trail: purchaseTrail(
              inScope(url, OVERVIEW_PATH),
              _('purchase_backend.configuration.title'),
              ctx.localeOf(url, req) === 'en' ? 'en' : 'vi',
            ),
          },
        ),
      }),
    })
  }
