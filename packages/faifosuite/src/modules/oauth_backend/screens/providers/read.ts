import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { rowListAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import type { RowListAnswer, RowListSearchOptions } from '../../../backend/row-list-read.ts'
import type { Req } from '../../../backend/screen.ts'
import { providerListSearch } from '../../search.ts'
import { oauthSearchFunctions } from '../shared.ts'
import { providerListRow } from './components/columns.ts'
import { PROVIDER_BAR } from './list.ts'
import { PROVIDERS_PATH } from './paths.ts'
import type { ProviderRow } from './types.ts'

export const providerBar = (_: Translator): RowListSearchOptions => ({
  name: PROVIDER_BAR,
  bodyId: 'oauth-provider-list',
  functions: oauthSearchFunctions,
  labels: { searchPlaceholder: _('oauth_backend.search.providers') },
})

/** One page of providers for whoever may list them. */
export const readProviders = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  href: unknown,
): Promise<RowListAnswer | null | undefined> => {
  if (!(await ctx.allows('oauth.listProviders', url, req))) return null
  const target = rowListTarget(url, href, PROVIDERS_PATH)
  if (!target) return undefined
  const _ = ctx.translate(ctx.localeOf(url, req))
  return rowListAnswer(ctx, url, req, {
    spec: providerListSearch,
    rows: (await ctx.call('oauth.listProviders', { includeArchived: true }, url, req)) as ProviderRow[],
    target,
    view: providerListRow,
    search: providerBar(_),
    groupLabel: (key, value) => {
      const on = String(value) === 'true'
      return _(
        `oauth_backend.state.${key === 'active' ? (on ? 'active' : 'archived') : on ? 'enabled' : 'disabled'}`,
      )
    },
  })
}
