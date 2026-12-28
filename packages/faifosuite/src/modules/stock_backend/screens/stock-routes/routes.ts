import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { recordModalCreateHref, recordModalHref } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { stockRouteListSearch } from '../../search.ts'
import { createOpen, createRecord, createRoute } from '../catalogue-create.ts'
import { invalidMessage, readNamed, searchedRows, selectionLabel } from '../page-route.ts'
import { localizedRouteName } from './names.ts'
import { stockRoutesPageView } from './page.tsx'
import { STOCK_ROUTES_PATH } from './paths.ts'
import { inScope } from '../../../../ui/scope.ts'

const create = {
  collection: STOCK_ROUTES_PATH,
  save: 'stock.saveRoute',
  values: (form: Record<string, string>) => ({
    name: form.name ?? '',
    sequence: Number(form.sequence || 10),
  }),
  // A new route has no rules yet, so it opens on its own page to take them.
  saved: (id: string) => `${STOCK_ROUTES_PATH}/${id}`,
}

const stockRoutes =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') return createRecord(ctx, url, req, create)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    const [rows, rules, locations, canCreate] = await Promise.all([
      ctx.call('stock.listRoutes', {}, url, req) as Promise<AnyRow[]>,
      ctx.call('stock.listRules', {}, url, req) as Promise<AnyRow[]>,
      // Rule places keep the names the warehouse gave them, as this list always showed.
      readNamed(ctx, url, req, 'stock.listLocations'),
      ctx.allows('stock.saveRoute', url, req),
    ])
    const locationNames = new Map(locations.map((row) => [String(row.id), String(row.name)]))
    const rulesOf = new Map<string, AnyRow[]>()
    for (const rule of rules) {
      const id = String(rule.routeId)
      rulesOf.set(id, [...(rulesOf.get(id) ?? []), rule])
    }
    return adminClientPage(ctx, url, req, {
      title: 'stock_backend.routes',
      words: ['stock_backend.'],
      view: stockRoutesPageView,
      prepare: async (_) => {
        const joined = (id: unknown, read: (rule: AnyRow) => string) =>
          [...new Set((rulesOf.get(String(id)) ?? []).map(read).filter(Boolean))].join(' · ')
        const place = (key: string) => (rule: AnyRow) => locationNames.get(String(rule[key] ?? '')) ?? ''
        return {
          ...(await searchedRows(ctx, url, req, _, {
            spec: stockRouteListSearch,
            name: 'stock-route',
            placeholder: _('stock_backend.routes'),
            rows: rows.map((row) => ({
              id: String(row.id),
              name: localizedRouteName(_, row),
              sequence: Number(row.sequence),
              sources: joined(row.id, place('locationSrcId')),
              destinations: joined(row.id, place('locationDestId')),
              ruleActions: joined(row.id, (rule) => selectionLabel(_, 'ruleAction', rule.action)),
              ruleCount: rulesOf.get(String(row.id))?.length ?? 0,
              href: recordModalHref(url, { kind: 'stock.route', id: String(row.id) }),
            })),
          })),
          createHref: canCreate ? recordModalCreateHref(url, { kind: 'stock.route' }) : null,
          create: createOpen(url)
            ? {
                action: inScope(url, `${STOCK_ROUTES_PATH}/new`),
                cancelHref: inScope(url, STOCK_ROUTES_PATH),
                errors: invalidMessage(url, _),
              }
            : null,
        }
      },
    })
  }

export const stockRoutesRoutes = {
  [STOCK_ROUTES_PATH]: stockRoutes,
  [`${STOCK_ROUTES_PATH}/new`]: createRoute(create),
}
