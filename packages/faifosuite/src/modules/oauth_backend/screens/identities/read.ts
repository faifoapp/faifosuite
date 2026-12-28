import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { rowListAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import type { RowListAnswer, RowListSearchOptions } from '../../../backend/row-list-read.ts'
import type { Req } from '../../../backend/screen.ts'
import { identityListSearch } from '../../search.ts'
import { oauthSearchFunctions } from '../shared.ts'
import { identityListRow } from './components/columns.ts'
import { IDENTITY_BAR } from './list.ts'
import { IDENTITIES_PATH } from './paths.ts'
import type { IdentityRow } from './types.ts'

export const identityBar = (_: Translator): RowListSearchOptions => ({
  name: IDENTITY_BAR,
  bodyId: 'oauth-identity-list',
  functions: oauthSearchFunctions,
  labels: { searchPlaceholder: _('oauth_backend.search.identities') },
})

/** One page of links, of one provider or person when the address names them. */
export const readIdentities = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  href: unknown,
): Promise<RowListAnswer | null | undefined> => {
  if (!(await ctx.allows('oauth.listIdentities', url, req))) return null
  const target = rowListTarget(url, href, IDENTITIES_PATH)
  if (!target) return undefined
  const _ = ctx.translate(ctx.localeOf(url, req))
  return rowListAnswer(ctx, url, req, {
    spec: identityListSearch,
    rows: (await ctx.call(
      'oauth.listIdentities',
      {
        providerId: target.searchParams.get('provider') || undefined,
        userId: target.searchParams.get('user') || undefined,
      },
      url,
      req,
    )) as IdentityRow[],
    target,
    view: identityListRow(_),
    search: identityBar(_),
    groupLabel: (_key, value) => String(value ?? '') || _('backend.chrome.groupEmpty'),
  })
}
