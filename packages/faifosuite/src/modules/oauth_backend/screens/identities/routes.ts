import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext, Translator } from '@faifoapp/ketjs'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { copyScope, inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import type { Req } from '../../../backend/screen.ts'
import { crossSite } from '../../../user_backend/request.ts'
import { identityListSearch } from '../../search.ts'
import type { ProviderRow } from '../providers/types.ts'
import { refused } from '../shared.ts'
import { identityContext } from './context.ts'
import { identityListProps } from './list.ts'
import { IDENTITIES_PATH, IDENTITIES_READ_PATH, IDENTITY_KIND, identityContextPath } from './paths.ts'
import { identityBar, readIdentities } from './read.ts'
import { identitiesPageView, type IdentitiesPageData } from './shell.tsx'

/** Whose links the address asks for, by name, and the way back to all of them. */
const narrowedTo = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
): Promise<IdentitiesPageData['narrowed']> => {
  const provider = url.searchParams.get('provider')
  const user = url.searchParams.get('user')
  if (!provider && !user) return null
  const [held, { users }] = await Promise.all([
    provider
      ? optionalRead<ProviderRow | null>(ctx, 'oauth.getProvider', { id: provider }, url, req, null)
      : null,
    user
      ? optionalRead<{ users: { id: string; name: string }[] }>(ctx, 'oauth.manageOptions', {}, url, req, {
          users: [],
        })
      : { users: [] },
  ])
  const names = [
    ...(provider ? [held?.name ?? provider] : []),
    ...(user ? [users.find((row) => row.id === user)?.name ?? user] : []),
  ]
  const all = copyScope(url, new URL(IDENTITIES_PATH, url))
  return {
    label: _('oauth_backend.identities.narrowed', { name: names.join(' · ') }),
    clearHref: `${all.pathname}${all.search}`,
  }
}

const identitiesPage =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('oauth.listIdentities', url, req))) return text('Forbidden', { status: 403 })
    const link = await ctx.allows('oauth.linkIdentity', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'oauth_backend.identities.title',
      active: IDENTITIES_PATH,
      view: identitiesPageView,
      words: ['oauth_backend.'],
      prepare: async (_, client): Promise<IdentitiesPageData> => {
        const target = rowListTarget(url, `${url.pathname}${url.search}`, IDENTITIES_PATH)!
        const href = `${target.pathname}${target.search}`
        const createHref = link ? recordModalCreateHref(target, { kind: IDENTITY_KIND }) : null
        const [config, narrowed, initial] = await Promise.all([
          rowListBar(ctx, url, req, identityListSearch, target, identityBar(_)),
          narrowedTo(ctx, url, req, _),
          client ? readIdentities(ctx, url, req, href) : null,
        ])
        return {
          createHref,
          narrowed,
          list: {
            ...identityListProps(_, {
              href,
              read: inScope(url, IDENTITIES_READ_PATH),
              controls: { kind: 'bar', config },
              createHref,
            }),
            ...(initial ? { initial } : {}),
          },
        }
      },
    })
  }

// The link form's own address from before the dialog: links open it over the list, forms still save.
const newIdentity =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'GET') {
      const list = copyScope(url, new URL(IDENTITIES_PATH, url))
      const provider = url.searchParams.get('provider')
      if (provider) list.searchParams.set('provider', provider)
      return seeOther(recordModalCreateHref(list, { kind: IDENTITY_KIND }))
    }
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    const form = await readForm(req)
    const result = await ctx.call(
      'oauth.linkIdentity',
      {
        id: randomUUID(),
        providerId: form.providerId ?? '',
        userId: form.userId ?? '',
        subject: form.subject ?? '',
        email: form.email || undefined,
        displayName: form.displayName || undefined,
        preferredUsername: form.preferredUsername || undefined,
      },
      url,
      req,
    )
    return (result as { ok?: boolean }).ok
      ? seeOther(inScope(url, IDENTITIES_PATH))
      : refused(ctx, url, req, result)
  }

const unlinkIdentity =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    const result = await ctx.call('oauth.unlinkIdentity', { id: params.id }, url, req)
    return (result as { ok?: boolean }).ok
      ? seeOther(inScope(url, IDENTITIES_PATH))
      : refused(ctx, url, req, result)
  }

export const identityRoutes: Record<string, RouteEntry> = {
  [IDENTITIES_PATH]: identitiesPage,
  [IDENTITIES_READ_PATH]: rowListReadRoute(readIdentities),
  [`${IDENTITIES_PATH}/new`]: newIdentity,
  [identityContextPath('{id}')]: identityContext,
  [`${IDENTITIES_PATH}/{id}/unlink`]: unlinkIdentity,
}
