import type { SaleGroup } from '../../group.ts'
import { salePaymentMethodIslands } from './islands.ts'
import { PAYMENT_METHOD_PATH } from './paths.ts'
import { paymentMethodRoutes } from './routes.ts'
import { paymentMethodMessages } from './words.ts'

export const paymentMethodsGroup: SaleGroup = {
  islands: salePaymentMethodIslands,
  menus: {
    // Payment methods are accounting's configuration. This module does not depend on the accounting app,
    // so the entry is declared under Sales and the viewer's menu moves it (backend/viewer-menu.ts).
    'sale.paymentMethods': {
      parent: 'admin.sale',
      label: 'paymentMethod.title',
      path: PAYMENT_METHOD_PATH,
      needs: 'sale.listPaymentMethods',
      for: ['sale.savePaymentMethod'],
      sequence: 2006,
    },
  },
  routes: paymentMethodRoutes,
  fills: { 'backend:runtime': `{% island "sale.payment-method-modal" %}` },
  messages: paymentMethodMessages,
}
