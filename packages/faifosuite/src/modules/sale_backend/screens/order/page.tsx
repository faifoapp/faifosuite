// The quotation and order page, client side: the entry of the `sale-order-modal.mjs` bundle
// (tools/build-backend-client.mjs). The definition names the record's context route, cards,
// dialogs and commands; the FaifoSuite record runtime renders it as a page. The views are in the
// sibling files: body.tsx composes the cards, aside.tsx the rail, actions.tsx the header,
// dialogs.tsx the nested steps and commands.ts what each submit sends.

import type { IslandController } from '@faifoapp/ketjs-view'
import { Badge, Inline } from 'faifo-design'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { revealLegacyRecordSection } from '../../../../ui/client/record-legacy-section.ts'
import { createRecordPage } from '../../../../ui/client/record-runtime.tsx'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import type { AddressedRecordPageProps } from '../../../../ui/record-islands.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { pageActions } from './components/actions.tsx'
import { aside } from './components/aside.tsx'
import { benefitDialogs } from './components/benefit-dialogs.tsx'
import { body } from './components/body.tsx'
import { createSaleOrderCache } from './cache.ts'
import { saleOrderLegacySections } from './legacy-sections.ts'
import { moneyMinor, scaleOf } from '../../../account/money.ts'
import { attachOrderPaymentDialogs } from '../order-payments/dialog-behavior.ts'
import { paymentCommands } from '../order-payments/commands.ts'
import {
  label as paymentLabel,
  orderPendingMinor,
  orderRemainingMinor,
  paymentDialogs,
} from './components/payment-dialogs.tsx'
import { commands } from './commands.ts'
import { copyDialog } from './components/copy-dialog.tsx'
import { orderDialogs } from './components/dialogs.tsx'
import { discountDialog } from './components/discount-dialog.tsx'
import { pageLang, t } from './shared.tsx'
import { templateDialogs } from './components/template-dialogs.tsx'
import type { SaleOrderModalData } from './types.ts'
import { orderPageUrl } from './urls.ts'

export type { SaleOrderModalData } from './types.ts'

export const saleOrderModalDefinition: RecordDefinition<SaleOrderModalData> = {
  observeDrafts: [
    'lines',
    'basis',
    'method',
    'value',
    'date',
    'reference',
    'proofAttachmentId',
    'proofTick',
    'staleRemaining',
    'sourceId',
    'selectedSourceIds',
    'refundMethodMode',
    'amount',
    'reason',
  ],
  kind: 'sale.order',
  // Wide even while new: the quotation's terms take the form's three columns instead of one long column.
  size: 'large',
  labels: () => USER_RECORD_LABELS[pageLang()],
  context: {
    route: (id, creating) => {
      const record = creating ? 'new' : encodeURIComponent(id)
      return `/admin/sales/record/${record}/context?lang=${pageLang()}`
    },
    query: ['company', 'branch'],
  },
  title: (c) => (c.creating ? t(c, 'action.create') : String(c.data.record.name)),
  status: (c) => {
    if (c.creating) return null
    const payments = c.data.orderPayments
    const paidFull =
      payments &&
      ['sent', 'sale'].includes(String(c.data.record.state)) &&
      moneyMinor(payments.total, scaleOf(payments.currency)) > 0n &&
      orderRemainingMinor(payments) <= 0n &&
      orderPendingMinor(payments) <= 0n
    return (
      <Inline
        items={[
          <Badge label={t(c, `state.${c.data.record.state}`)} />,
          ...(paidFull ? [<Badge label={paymentLabel(c, 'paidFull')} tone="positive" />] : []),
          ...(c.data.record.locked ? [<Badge label={t(c, 'order.locked')} tone="warning" />] : []),
        ]}
      />
    )
  },
  body,
  pageActions,
  // The rail holds the order's delivery plan (P51), then its conversation and activities.
  pageAside: aside,
  pageAsideLabel: (c) => t(c, 'order.aside.label'),
  pageAsideWhenStacked: 'after',
  // The rail sits beside the order only where the lines still have room for their columns (D22).
  pageAsideBreakpoint: 'wide',
  dialogs: {
    copy: copyDialog,
    ...benefitDialogs,
    ...templateDialogs,
    discount: discountDialog,
    ...orderDialogs,
    ...paymentDialogs,
  },
  commands: { ...commands, ...paymentCommands },
}

// The page's view state and context live in a Store and a Mirror of its own, so no module-level
// variable holds an order. The create command declares its form schema (form.ts); the other
// commands send the whole input the server function reads, and the function checks it again.
export const saleOrderPageDefinition: RecordDefinition<SaleOrderModalData> = {
  ...saleOrderModalDefinition,
  cache: false,
  headerPreview: true,
  pageRuntime: () => createRecordPageRuntime({ kind: 'sale.order' }),
}

export const saleOrderPage = (props: AddressedRecordPageProps): IslandController => {
  const source = new URL(props.href, typeof location === 'undefined' ? 'http://ket.local' : location.href)
  let read: ReturnType<typeof createSaleOrderCache>['read'] | undefined
  const definition: RecordDefinition<SaleOrderModalData> = {
    ...saleOrderPageDefinition,
    pageRuntime: () => {
      const runtime = createRecordPageRuntime<SaleOrderModalData>({ kind: 'sale.order' })
      return { ...runtime, read: (...args) => read!(runtime.read, ...args) }
    },
  }
  const controller = createRecordPage(definition, { path: orderPageUrl, pageTabQuery: false })(props)
  return {
    ...controller,
    mount(context) {
      read = createSaleOrderCache(context.lifetime, source).read
      controller.mount?.(context)
      if (context.root instanceof HTMLElement) {
        revealLegacyRecordSection(context.root, source, context.lifetime, saleOrderLegacySections)
        attachOrderPaymentDialogs(context.root, context.lifetime)
      }
    },
  }
}
