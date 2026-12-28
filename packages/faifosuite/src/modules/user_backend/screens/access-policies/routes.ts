import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, Row, ServeContext, Translator } from '@faifoapp/ketjs'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListAnswer, rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import type { Req } from '../../../backend/screen.ts'
import { accessPolicyListSearch } from '../../search.ts'
import { accessPolicyGridRow, accessPolicyListBarOptions, accessPolicyListProps } from './list.ts'
import type { AccessPolicyMatchKind, AccessPolicyRow } from './list.ts'
import { POLICIES_PATH, POLICIES_READ_PATH } from './paths.ts'
import { accessPoliciesPageView } from './shell.tsx'
import { inScope } from '../../../../ui/scope.ts'

/** The rules as the list reads them: who each matches, and every role it gives at its place, in words. */
export const accessPolicyRows = (
  _: Translator,
  policies: readonly Row[],
  roles: readonly Row[],
  companies: readonly Row[],
): AccessPolicyRow[] => {
  const roleNames = new Map(roles.map((row) => [String(row.id), String(row.name)]))
  const companyNames = new Map(companies.map((row) => [String(row.id), String(row.name)]))
  return policies.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    active: row.active === true,
    match: {
      kind: row.matchKind as AccessPolicyMatchKind,
      value: String(row.matchLabel ?? row.matchValue),
    },
    grants: (row.roleIds as string[]).map((id) => ({
      roleName: roleNames.get(id) ?? id,
      scope:
        row.scopeKind === 'tenant'
          ? _('user_backend.scope.tenant')
          : [
              row.companyLabel ?? companyNames.get(String(row.companyId)),
              row.scopeKind === 'branch' ? row.branchLabel : null,
            ]
              .filter(Boolean)
              .join(' · '),
    })),
    memberCount: Number(row.memberCount ?? 0),
  }))
}

/** A group of rules reads as the condition it matches by. */
export const accessPolicyGroupLabel =
  (_: Translator) =>
  (_key: string, value: unknown): string =>
    _(`user_backend.policy.match.${String(value)}`)

/** One page of the rules, for whoever may list them. */
const readPolicies = async (ctx: ServeContext, url: URL, req: Req, href: unknown) => {
  if (!(await ctx.allows('user.listAccessPolicies', url, req))) return null
  const target = rowListTarget(url, href, POLICIES_PATH)
  if (!target) return undefined
  const _ = ctx.translate(ctx.localeOf(url, req))
  const [policies, roles, companies] = await Promise.all([
    ctx.call('user.listAccessPolicies', {}, url, req) as Promise<Row[]>,
    ctx.call('user.listRoles', {}, url, req) as Promise<Row[]>,
    ctx.call('company.listCompanies', {}, url, req) as Promise<Row[]>,
  ])
  return rowListAnswer(ctx, url, req, {
    spec: accessPolicyListSearch,
    rows: accessPolicyRows(_, policies, roles, companies),
    target,
    view: accessPolicyGridRow(_),
    search: accessPolicyListBarOptions(_),
    groupLabel: accessPolicyGroupLabel(_),
  })
}

export const accessPolicyRoutes: Record<string, RouteEntry> = {
  // On a direct visit: the frame, the bar and the loading table; its rows come from the read below.
  [POLICIES_PATH]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      if (!(await ctx.allows('user.listAccessPolicies', url, req))) return text('Forbidden', { status: 403 })
      const canCreate = await ctx.allows('user.saveAccessPolicy', url, req)
      return adminClientPage(ctx, url, req, {
        title: 'user_backend.policy.title',
        active: POLICIES_PATH,
        view: accessPoliciesPageView,
        words: ['user_backend.'],
        prepare: async (_, client) => {
          const target = rowListTarget(url, `${url.pathname}${url.search}`, POLICIES_PATH)!
          const href = `${target.pathname}${target.search}`
          const createHref = canCreate ? recordModalCreateHref(target, { kind: 'user.accessPolicy' }) : null
          const [bar, initial] = await Promise.all([
            rowListBar(ctx, url, req, accessPolicyListSearch, target, accessPolicyListBarOptions(_)),
            client ? readPolicies(ctx, url, req, href) : null,
          ])
          const list = accessPolicyListProps(_, {
            href,
            read: inScope(url, POLICIES_READ_PATH),
            bar,
            createHref,
          })
          return { list: initial ? { ...list, initial } : list, createHref }
        },
      })
    },
  [POLICIES_READ_PATH]: rowListReadRoute(readPolicies),
}
