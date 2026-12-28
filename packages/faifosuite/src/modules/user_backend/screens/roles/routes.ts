import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListAnswer, rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import type { Req } from '../../../backend/screen.ts'
import { roleListSearch } from '../../search.ts'
import type { RoleRow } from '../types.ts'
import { roleGridRow, roleListBarOptions, roleListProps } from './list.ts'
import { ROLES_PATH, ROLES_READ_PATH } from './paths.ts'
import { rolesPageView } from './shell.tsx'
import { inScope } from '../../../../ui/scope.ts'

/** The roles the list shows: the standard ones, which are the only ones a person can be given. */
export const listedRoles = (roles: readonly RoleRow[]): RoleRow[] =>
  roles.filter((row) => row.mode === 'managed')

/** One page of the roles list, for whoever may list roles. */
const readRoles = async (ctx: ServeContext, url: URL, req: Req, href: unknown) => {
  if (!(await ctx.allows('user.listRoles', url, req))) return null
  const target = rowListTarget(url, href, ROLES_PATH)
  if (!target) return undefined
  const _ = ctx.translate(ctx.localeOf(url, req))
  const roles = (await ctx.call('user.listRoles', {}, url, req)) as RoleRow[]
  return rowListAnswer(ctx, url, req, {
    spec: roleListSearch,
    rows: listedRoles(roles),
    target,
    view: roleGridRow,
    search: roleListBarOptions(_),
  })
}

export const roleRoutes: Record<string, RouteEntry> = {
  // On a direct visit: the frame, the bar and the loading table; its rows come from the read below.
  [ROLES_PATH]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      return adminClientPage(ctx, url, req, {
        title: 'user_backend.roles.title',
        active: ROLES_PATH,
        view: rolesPageView,
        words: ['user_backend.'],
        prepare: async (_, client) => {
          const target = rowListTarget(url, `${url.pathname}${url.search}`, ROLES_PATH)!
          const href = `${target.pathname}${target.search}`
          const [bar, initial] = await Promise.all([
            rowListBar(ctx, url, req, roleListSearch, target, roleListBarOptions(_)),
            client ? readRoles(ctx, url, req, href) : null,
          ])
          const list = roleListProps(_, { href, read: inScope(url, ROLES_READ_PATH), bar })
          return { list: initial ? { ...list, initial } : list, createHref: null }
        },
      })
    },
  [ROLES_READ_PATH]: rowListReadRoute(readRoles),
}
