import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { inLocale } from '../../../backend/screen.ts'
import { PROFILE_PATH } from '../../../user_backend/screens/profile/paths.ts'
import type { IdentityRow } from '../identities/types.ts'
import { LINK_PATH } from './paths.ts'
import { linkPageView } from './shell.tsx'

type PublicProvider = { id: string; code: string; name: string }

const linkPage =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    // The provider's answer comes back to this browser's own session, so a gateway identity is not enough.
    const sessions = await ctx.sessionsOf(url, req)
    if (!(await sessions?.of(req)))
      return text(ctx.translate(ctx.localeOf(url, req))('oauth_backend.error.unauthorized'), { status: 401 })
    return adminClientPage(ctx, url, req, {
      title: 'oauth_backend.link.title',
      active: PROFILE_PATH,
      view: linkPageView,
      words: ['oauth_backend.'],
      prepare: async () => {
        const [providers, identities] = await Promise.all([
          ctx.call('oauth.publicProviders', {}, url, req) as Promise<PublicProvider[]>,
          ctx.call('oauth.myIdentities', {}, url, req) as Promise<IdentityRow[]>,
        ])
        const linked = new Set(identities.map((identity) => identity.providerId))
        return {
          providers: providers.map((provider) => ({
            id: provider.id,
            name: provider.name,
            linked: linked.has(provider.id),
            startHref: inLocale(
              url,
              `/auth/oauth/${encodeURIComponent(provider.code)}/start?mode=link&next=${PROFILE_PATH}`,
            ),
          })),
        }
      },
    })
  }

export const linkRoutes: Record<string, RouteEntry> = { [LINK_PATH]: linkPage }
