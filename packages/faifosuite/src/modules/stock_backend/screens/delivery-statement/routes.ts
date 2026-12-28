import type { Row } from '@faifoapp/ketjs'
import { stockRecordBack } from '../../record-navigation.ts'
import { DELIVERY_PATHS, DELIVERY_TITLES } from '../delivery/shared.ts'
import { recordPageRoute } from '../page-route.ts'
import { deliveryStatementContext } from './context.ts'
import { statementPageView } from './page.tsx'

/** A carrier statement's page; `new` creates one. */
export const deliveryStatementRoutes = {
  [`${DELIVERY_PATHS.statements}/{id}`]: recordPageRoute(statementPageView, {
    words: ['stock_backend.statement.', 'stock_backend.delivery.'],
    lockedTitle: DELIVERY_TITLES.statements,
    load: async (ctx, url, req, id, _) => {
      const creating = id === 'new'
      const need = creating ? 'stock.saveDeliveryStatement' : 'stock.getDeliveryStatement'
      if (!(await ctx.allows(need, url, req))) return 'locked'
      const statement = creating
        ? null
        : ((await ctx.call('stock.getDeliveryStatement', { id }, url, req)) as Row | null)
      if (!creating && !statement) return 'missing'
      return {
        title: statement ? String(statement.name) : _('stock_backend.statement.new'),
        joint: 'stock_backend:delivery-statement.page',
        props: { id, back: stockRecordBack(url, DELIVERY_PATHS.statements), width: 'wide' },
      }
    },
  }),
  '/admin/stock/delivery-statement/{id}/context': deliveryStatementContext,
}
