import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { formRefusal, readForm, seeOther } from '../../../backend/forms.ts'
import type { AnyRow, Req } from '../../../backend/screen.ts'
import { crossSite, readNamed, recordOptions, selectionLabel } from '../page-route.ts'
import { localizedRouteName, localizedRuleName } from '../stock-routes/names.ts'
import { STOCK_ROUTES_PATH } from '../stock-routes/paths.ts'
import { routeForm, ruleForm } from './form.ts'
import { stockRoutePageView } from './page.tsx'
import { inScope } from '../../../../ui/scope.ts'

type Refused = {
  intent: 'route' | 'rule'
  values: Record<string, string>
  fields: Record<string, string>
  sentences: string[]
}

/**
 * The page holds two forms: the route's own fields, and one that adds a rule to it. A refused one
 * comes back with what was typed and each complaint on its field.
 */
const save = async (ctx: ServeContext, url: URL, req: Req, route: AnyRow): Promise<Refused | null> => {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const values = await readForm(req)
  const intent = values.intent === 'route' ? 'route' : 'rule'
  const refusal = formRefusal(_)
  const command = () => {
    if (intent === 'route') {
      const form = refusal.check(routeForm, values)
      // The page shows a built-in route's name in the reader's language; unchanged, the stored one stays.
      const name = form?.name === localizedRouteName(_, route) ? String(route.name) : form?.name
      return form && { fn: 'stock.saveRoute', input: { id: route.id, name, sequence: form.sequence ?? 10 } }
    }
    const form = refusal.check(ruleForm, values)
    if (!form) return null
    const { locationSrcId, sequence, ...rule } = form
    return {
      fn: 'stock.saveRule',
      input: {
        ...rule,
        id: randomUUID(),
        routeId: route.id,
        sequence: sequence ?? 20,
        ...(locationSrcId ? { locationSrcId } : {}),
      },
    }
  }
  const asked = command()
  if (asked && ((await ctx.call(asked.fn, asked.input, url, req)) as { ok?: boolean }).ok) return null
  const fields = Object.fromEntries(
    Object.keys((intent === 'route' ? routeForm : ruleForm).fields).flatMap((field) => {
      const message = refusal.error(field)
      return message ? [[field, message]] : []
    }),
  )
  return { intent, values, fields, sentences: [_('stock_backend.error.invalid'), ...refusal.sentences()] }
}

const stockRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const routes = (await ctx.call('stock.listRoutes', {}, url, req)) as AnyRow[]
    const route = routes.find((row) => row.id === params.id)
    if (!route) return text('Route not found', { status: 404 })
    if (!['GET', 'POST'].includes(req.method ?? 'GET')) return text('GET or POST', { status: 405 })
    let refused: Refused | null = null
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      refused = await save(ctx, url, req, route)
      if (!refused) return seeOther(inScope(url, `${STOCK_ROUTES_PATH}/${params.id}`))
    }
    const [rules, locations, pickingTypes, savesRoute, savesRule] = await Promise.all([
      ctx.call('stock.listRules', { routeId: params.id }, url, req) as Promise<AnyRow[]>,
      readNamed(ctx, url, req, 'stock.listLocations'),
      readNamed(ctx, url, req, 'stock.listPickingTypes'),
      ctx.allows('stock.saveRoute', url, req),
      ctx.allows('stock.saveRule', url, req),
    ])
    const locationById = new Map(locations.map((row) => [String(row.id), String(row.name)]))
    const pickingTypeById = new Map(pickingTypes.map((row) => [String(row.id), String(row.name)]))
    return adminClientPage(ctx, url, req, {
      // The tab names the route, as its page does.
      title: localizedRouteName(ctx.translate(ctx.localeOf(url, req)), route),
      translate: false,
      ...(refused ? { status: 422 } : {}),
      words: ['stock_backend.'],
      view: stockRoutePageView,
      prepare: (_) => {
        const answered = (intent: Refused['intent']) => (refused?.intent === intent ? refused : null)
        return {
          route: {
            id: String(route.id),
            name: localizedRouteName(_, route),
            sequence: Number(route.sequence),
            active: route.active !== false,
          },
          rows: rules.map((row) => ({
            id: String(row.id),
            name: localizedRuleName(_, row),
            action: String(row.action),
            actionLabel: selectionLabel(_, 'ruleAction', row.action),
            sequence: Number(row.sequence),
            source: row.locationSrcId
              ? (locationById.get(String(row.locationSrcId)) ?? String(row.locationSrcId))
              : '—',
            destination: locationById.get(String(row.locationDestId)) ?? String(row.locationDestId),
            operationType: pickingTypeById.get(String(row.pickingTypeId)) ?? String(row.pickingTypeId),
            procureMethod: selectionLabel(_, 'procureMethod', row.procureMethod),
          })),
          locations: recordOptions(locations),
          pickingTypes: recordOptions(pickingTypes),
          action: inScope(url, `${STOCK_ROUTES_PATH}/${params.id}`),
          backHref: inScope(url, STOCK_ROUTES_PATH),
          editable: savesRoute && savesRule,
          routeErrors: answered('route')?.sentences,
          ruleErrors: answered('rule')?.sentences,
          routeRefused: answered('route'),
          ruleRefused: answered('rule'),
        }
      },
    })
  }

export const stockRouteRoutes = { [`${STOCK_ROUTES_PATH}/{id}`]: stockRoute }
