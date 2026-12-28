// What each submit of the order page sends. Every command names the function (or route) and
// builds its whole input here: the id, the revision the page was read at and the values, so the
// server never has to guess what the page meant. The create command also declares the form
// schema (form.ts) the server function applies again.

import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { benefitCommands } from './components/benefit-dialogs.tsx'
import { copyCommand } from './components/copy-dialog.tsx'
import { discountCommand } from './components/discount-dialog.tsx'
import { depositAmountForm, depositPercentForm, orderCreateForm } from './form.ts'
import { invoiceGridQuantities } from './invoice-input.ts'
import { catalogueDraftInput } from './components/lines.tsx'
import { postedLineGrid } from './components/line-grid.tsx'
import { deliveryIssueField, postedWindow, postedWords } from './delivery-hours.ts'
import { input, t } from './shared.tsx'
import type { Context } from './shared.tsx'
import { templateCommands } from './components/template-dialogs.tsx'
import type { Row, SaleOrderModalData } from './types.ts'
import { catalogueHref, sectionHref } from './urls.ts'
import { salesOrderPath } from './paths.ts'

type Commands = NonNullable<RecordDefinition<SaleOrderModalData>['commands']>

/** The relation picker records each pick in view state, so a pick of the preselected default still counts. */
const UNPICKED = '\u0000unpicked'
const pricelistPicked = (c: Context): boolean => c.state('pricelistId', UNPICKED) !== UNPICKED

/** A create form names only what was filled in. */
const withoutEmpty = (values: Row) => Object.fromEntries(Object.entries(values).filter(([, value]) => value))

const revision = (c: Context): number => Number(c.data.record.revision)

/** One command per way of naming the money, so each schema can require the one the reader chose. */
const depositCommand = (key: 'percent' | 'amount', form: typeof depositPercentForm): Commands[string] => ({
  route: `/admin/sales/order-command?form=deposit-${key}`,
  form,
  input: (data, c) => ({
    id: c.data.draftId,
    orderId: c.id,
    [key]: String(data.get('value') ?? ''),
    ...input(data, ['method', 'date', 'memo']),
  }),
  issueField: (field) => {
    if (field === 'percent' || field === 'amount') return 'value'
    if (field === 'journalId' || field === 'destinationAccountId') return 'method'
    return field
  },
  after: 'reload',
})

export const commands: Commands = {
  copy: copyCommand,
  ...benefitCommands,
  ...templateCommands,
  discount: discountCommand,
  tags: {
    fn: 'sale.setOrderTags',
    input: (form, c) => ({
      id: c.id,
      tagIds: String(form.get('tagIds') ?? '')
        .split(',')
        .filter(Boolean),
    }),
    after: 'reload',
  },
  sales: {
    fn: 'sale.setOrderSalesperson',
    input: (form, c) => {
      const userId = String(form.get('userId') ?? '') || null
      const teamId = String(form.get('teamId') ?? '') || null
      // A team left as it was follows a new salesperson; one changed here stays as chosen.
      return {
        id: c.id,
        userId,
        ...(teamId !== (c.data.record.teamId || null) ? { teamId } : {}),
      }
    },
    after: 'reload',
  },
  buyer: {
    fn: 'sale.setOrderBuyer',
    input: (form, c) => ({
      id: c.id,
      expectedRevision: revision(c),
      partnerId: String(form.get('partnerId') ?? '') || null,
      invoiceToOrganisation: form.get('invoiceToOrganisation') === 'true',
    }),
    after: 'reload',
  },
  prices: {
    fn: 'sale.updatePrices',
    input: (form, c) => ({
      id: c.id,
      expectedRevision: revision(c),
      pricelistId: String(form.get('pricelistId') ?? '') || null,
    }),
    after: 'reload',
  },
  openVariantMatrix: {
    fn: 'sale.saveCatalogueDraft',
    input: (form, c) => ({ ...catalogueDraftInput(c), templateId: String(form.get('templateId') ?? '') }),
    clearRecordDrafts: [
      'lines',
      'shippingPolicy',
      'commitmentDate',
      'commitmentFrom',
      'commitmentTo',
      'cardMessage',
      'ribbonText',
    ],
    navigate: (value, c) => {
      const url = new URL(catalogueHref(c.id), location.href)
      url.pathname = salesOrderPath(c.data.record.state, c.id)
      const returnTo = new URL(location.href).searchParams.get('returnTo')
      if (returnTo !== null) url.searchParams.set('returnTo', returnTo)
      url.searchParams.set('record', 'sale.variantMatrix:' + String((value as Row).templateId))
      url.searchParams.set('matrixOrderId', c.id)
      return url.pathname + url.search
    },
    after: 'stay',
  },
  catalogue: {
    fn: 'sale.saveCatalogueDraft',
    input: (_form, c) => catalogueDraftInput(c),
    issueField: () => '',
    navigate: (_value, c) => catalogueHref(c.id),
    after: 'stay',
  },
  optionalSections: {
    fn: 'sale.setOptionalSections',
    issueField: () => '',
    input: (form, c) => ({
      id: c.id,
      expectedRevision: revision(c),
      sectionIds: form.getAll('sectionIds').map(String),
    }),
    after: 'reload',
  },
  saveDeliveryPromise: {
    fn: 'sale.saveDeliveryPromise',
    input: (form, c) => ({
      id: c.id,
      expectedRevision: revision(c),
      shippingPolicy: String(form.get('shippingPolicy') ?? 'direct'),
      commitmentDate: String(form.get('commitmentDate') ?? '') || null,
      ...postedWindow(form),
      ...postedWords(form),
    }),
    issueField: deliveryIssueField,
    after: 'reload',
  },
  saveLines: {
    fn: 'sale.applyLineGrid',
    // Grid values live in a hidden field: surface refusals in the record's visible summary.
    issueField: () => '',
    input: (form, c) => ({
      id: c.id,
      expectedRevision: revision(c),
      changes: postedLineGrid(form),
    }),
    after: 'reload',
  },
  create: {
    route: '/admin/sales/order-command?form=create',
    form: orderCreateForm,
    input: (form, c) => ({
      id: c.data.draftId,
      // The preselected default goes unnamed while the seller leaves the picker alone: the server
      // applies the customer's own pricelist first and the same default otherwise (D11, D14), as the
      // picker's help says. Once the seller picks one, even the default again, it is sent.
      ...(!c.data.record.pricelistId || pricelistPicked(c) ? input(form, ['pricelistId']) : {}),
      ...input(form, [
        'partnerId',
        'warehouseId',
        'paymentTermId',
        'clientOrderRef',
        'dateOrder',
        'validityDate',
        'commitmentDate',
        'shippingPolicy',
        'notes',
        // Empty: the customer's salesperson or the creator, and their team (D16).
        'userId',
        'teamId',
        'cardMessage',
        'ribbonText',
      ]),
      ...withoutEmpty(postedWindow(form)),
    }),
    issueField: deliveryIssueField,
    after: 'open',
  },
  send: { fn: 'sale.sendQuotation', input: (_form, c) => ({ id: c.id }), after: 'reload' },
  // Confirm and cancel go through the order-command route, which picks `loyalty_sale` where it
  // is composed. A confirmed quotation is an order, a cancelled or reset one a quotation: the
  // page moves to the address of the list it now belongs to.
  confirm: {
    route: '/admin/sales/order-command',
    input: (_form, c) => ({ command: 'confirmOrder', id: c.id, expectedRevision: revision(c) }),
    navigate: (_value, c) => sectionHref('orders', c.id),
    after: 'reload',
  },
  reset: {
    fn: 'sale.resetOrder',
    input: (_form, c) => ({ id: c.id }),
    navigate: (_value, c) => sectionHref('quotations', c.id),
    after: 'reload',
  },
  sync: { fn: 'sale.syncDeliveries', input: (_form, c) => ({ id: c.id }), after: 'reload' },
  lock: { fn: 'sale.lockOrder', input: (_form, c) => ({ id: c.id, locked: true }), after: 'reload' },
  unlock: { fn: 'sale.lockOrder', input: (_form, c) => ({ id: c.id, locked: false }), after: 'reload' },
  cancel: {
    route: '/admin/sales/order-command',
    input: (_form, c) => ({ command: 'cancelOrder', id: c.id, expectedRevision: revision(c) }),
    navigate: (_value, c) => sectionHref('quotations', c.id),
    after: 'reload',
    confirm: (c) => t(c, 'modal.confirmCancel'),
  },
  bill: {
    fn: 'sale.createOrderInvoice',
    input: (form, c) => ({
      id: c.data.draftId,
      orderId: c.id,
      expectedRevision: revision(c),
      quantities: invoiceGridQuantities(String(form.get('quantities') ?? '')),
      ...input(form, ['invoiceDate']),
    }),
    issueField: (field) => (field === 'taxAccountId' ? 'accounting' : field),
    after: 'reload',
  },
  deposit: depositCommand('percent', depositPercentForm),
  depositAmount: depositCommand('amount', depositAmountForm),
  applyDeposit: {
    fn: 'sale.applyDeposit',
    input: (form, c) => ({ orderId: c.id, ...input(form, ['paymentId', 'invoiceId']) }),
    after: 'reload',
  },
}
