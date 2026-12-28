import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { recordModalCreateHref, recordModalHref } from '../../../../ui/record-islands.tsx'
import { copyScope, inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import type { Req } from '../../../backend/screen.ts'
import { crossSite } from '../../../user_backend/request.ts'
import type { CollectionPageData } from '../../../user_backend/screens/collection-page.tsx'
import { providerListSearch } from '../../search.ts'
import { refused } from '../shared.ts'
import { providerContext } from './context.ts'
import { providerListProps } from './list.ts'
import {
  callbackUri,
  PROVIDER_KIND,
  PROVIDERS_PATH,
  PROVIDERS_READ_PATH,
  providerContextPath,
  providerPath,
} from './paths.ts'
import { providerBar, readProviders } from './read.ts'
import { providersPageView } from './shell.tsx'
import type { ProviderRow } from './types.ts'

const providersPage =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('oauth.listProviders', url, req))) return text('Forbidden', { status: 403 })
    const create = await ctx.allows('oauth.saveProvider', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'oauth_backend.providers.title',
      active: PROVIDERS_PATH,
      view: providersPageView,
      words: ['oauth_backend.'],
      prepare: async (_, client): Promise<CollectionPageData> => {
        const target = rowListTarget(url, `${url.pathname}${url.search}`, PROVIDERS_PATH)!
        const href = `${target.pathname}${target.search}`
        const createHref = create ? recordModalCreateHref(target, { kind: PROVIDER_KIND }) : null
        const [config, initial] = await Promise.all([
          rowListBar(ctx, url, req, providerListSearch, target, providerBar(_)),
          client ? readProviders(ctx, url, req, href) : null,
        ])
        return {
          createHref,
          list: {
            ...providerListProps(_, {
              href,
              read: inScope(url, PROVIDERS_READ_PATH),
              controls: { kind: 'bar', config },
              createHref,
            }),
            ...(initial ? { initial } : {}),
          },
        }
      },
    })
  }

/** A posted form as the provider's old page sent it: every setting, checkboxes only when on. */
const typed = (form: Record<string, string>, id: string, url: URL) => {
  const code = String(form.code ?? '')
    .trim()
    .toLowerCase()
  return {
    id,
    code,
    name: form.name ?? '',
    protocol: form.protocol || 'oidc',
    issuer: form.issuer ?? '',
    clientId: form.clientId ?? '',
    clientAuthMethod: form.clientAuthMethod || 'none',
    clientSecretEnv: form.clientSecretEnv || undefined,
    scopes: form.scopes || 'openid profile email',
    redirectUri: form.redirectUri || callbackUri(url.origin, code),
    allowedAlgorithms: form.allowedAlgorithms || 'RS256',
    allowLinking: form.allowLinking === '1',
    autoProvision: form.autoProvision === '1',
    requireVerifiedEmail: form.requireVerifiedEmail === '1',
    defaultCompanyId: form.defaultCompanyId || undefined,
    defaultRoleId: form.defaultRoleId || undefined,
    sequence: Number(form.sequence || 10),
    active: form.active === '1',
  }
}

const saveTyped = async (ctx: ServeContext, url: URL, req: Req, id: string) => {
  if (crossSite(req)) return text('Forbidden', { status: 403 })
  const result = await ctx.call('oauth.saveProvider', typed(await readForm(req), id, url), url, req)
  return (result as { ok?: boolean }).ok
    ? seeOther(inScope(url, providerPath(id)))
    : refused(ctx, url, req, result)
}

const listIn = (url: URL): URL => copyScope(url, new URL(PROVIDERS_PATH, url))

// The provider's own addresses from before the dialog: links open it over the list, forms still save.
const newProvider =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'GET') return seeOther(recordModalCreateHref(listIn(url), { kind: PROVIDER_KIND }))
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    return saveTyped(ctx, url, req, randomUUID())
  }

const oneProvider =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const id = params.id ?? ''
    const held = (await ctx.call('oauth.getProvider', { id }, url, req)) as ProviderRow | null
    if (!held)
      return text(ctx.translate(ctx.localeOf(url, req))('oauth_backend.error.notFound'), { status: 404 })
    if (req.method === 'GET') return seeOther(recordModalHref(listIn(url), { kind: PROVIDER_KIND, id }))
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    return saveTyped(ctx, url, req, id)
  }

const archiveProvider =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    const form = await readForm(req)
    await ctx.call('oauth.archiveProvider', { id: params.id, active: form.action === 'restore' }, url, req)
    return seeOther(inScope(url, providerPath(params.id ?? '')))
  }

export const providerRoutes: Record<string, RouteEntry> = {
  [PROVIDERS_PATH]: providersPage,
  [PROVIDERS_READ_PATH]: rowListReadRoute(readProviders),
  [providerPath('new')]: newProvider,
  [providerPath('{id}')]: oneProvider,
  [providerContextPath('{id}')]: providerContext,
  [`${providerPath('{id}')}/archive`]: archiveProvider,
}
