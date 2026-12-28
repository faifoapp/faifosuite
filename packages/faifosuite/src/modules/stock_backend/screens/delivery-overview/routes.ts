import { encodeListState, text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext } from '@faifoapp/ketjs'
import { formatMoney } from '../../../../ui/money-format.ts'
import { inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { DELIVERY_PATHS } from '../delivery/shared.ts'
import { deliveryOverviewPageView } from './page.tsx'

/** K51: a tile opens the parcels it counts, by the status filter of their list. */
const shipmentsIn = (url: URL, statuses: string[]) =>
  inScope(
    url,
    encodeListState(
      {
        q: '',
        presets: [],
        filters: [
          statuses.length === 1
            ? { kind: 'rule', field: 'status', operator: 'equals', value: statuses[0] }
            : { kind: 'rule', field: 'status', operator: 'anyOf', value: statuses },
        ],
        groupBy: [],
        sort: [],
        openGroups: [],
        groupPages: {},
        page: 1,
        includeArchived: false,
        favoriteId: null,
      } as never,
      DELIVERY_PATHS.shipments,
    ),
  )

const deliveryOverview =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const page = {
      title: 'stock_backend.overview.delivery.title',
      words: ['stock_backend.overview.delivery.', 'stock_backend.delivery.', 'stock_backend.shipment.locked'],
      view: deliveryOverviewPageView,
    }
    if (!(await ctx.allows('stock.getDeliveryOverview', url, req)))
      return adminClientPage(ctx, url, req, {
        ...page,
        status: 403,
        prepare: () => ({ overview: null }),
      })
    const [overview, queue, statements] = await Promise.all([
      ctx.call('stock.getDeliveryOverview', {}, url, req) as Promise<Row>,
      optionalRead<Row[]>(ctx, 'stock.listDispatchQueue', {}, url, req, []),
      ctx.allows('stock.listDeliveryStatements', url, req),
    ])
    const carriers = (overview.carriers as Row[]) ?? []
    return adminClientPage(ctx, url, req, {
      ...page,
      prepare: (_) => {
        const money = (value: unknown) => formatMoney(_, value ?? '0', overview.currency)
        const count = (key: string) =>
          String(carriers.reduce((total, row) => total + Number(row[key] ?? 0), 0))
        const cash = (key: string) =>
          money(
            String(
              carriers.reduce(
                (total, row) => total + BigInt(String(row[key] ?? '0').split('.')[0] || '0'),
                0n,
              ),
            ),
          )
        const dispatchHref = inScope(url, DELIVERY_PATHS.dispatch)
        const shipmentsHref = inScope(url, DELIVERY_PATHS.shipments)
        const statementsHref = statements ? inScope(url, DELIVERY_PATHS.statements) : null
        return {
          overview: {
            tiles: [
              { id: 'dispatch', value: String((queue ?? []).length), href: dispatchHref },
              { id: 'toHandOver', value: count('toHandOver'), href: shipmentsIn(url, ['booked']) },
              { id: 'shipping', value: count('shipping'), href: shipmentsIn(url, ['shipping']) },
              { id: 'failed', value: count('failed'), href: shipmentsIn(url, ['failed']) },
              {
                id: 'codShipping',
                value: cash('codShipping'),
                href: shipmentsIn(url, ['shipping', 'failed']),
              },
              { id: 'codHeld', value: cash('codHeld'), href: statementsHref ?? shipmentsHref },
            ],
            carriers: carriers.map((row) => ({
              id: String(row.id),
              name: `${String(row.name)} · ${String(row.code)}`,
              toHandOver: String(row.toHandOver ?? 0),
              shipping: String(row.shipping ?? 0),
              failed: String(row.failed ?? 0),
              toSettle: String(row.toSettle ?? 0),
              codShipping: money(row.codShipping),
              codHeld: money(row.codHeld),
            })),
            dispatchHref,
            shipmentsHref,
            statementsHref,
          },
        }
      },
    })
  }

export const deliveryOverviewRoutes = { '/admin/stock/delivery': deliveryOverview }
