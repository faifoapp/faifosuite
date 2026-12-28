import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { formatMoney, formatNumber } from '../../../../ui/index.ts'
import { minorText, moneyMinor, scaleOf } from '../../../account/money.ts'
import { choices, type AnyRow, type Req } from '../../../backend/screen.ts'
import { allowedCommands } from '../../commands.ts'
import { ORDERS_PATH, posRecordBack, posScopeQuery } from '../../navigation.ts'
import type { PosField } from '../../shared/fields.tsx'
import {
  customerNames,
  invoiceToField,
  labelOf,
  listOf,
  markupOf,
  namesOf,
  posLang,
} from '../../shared/read.ts'
import type { PosOrderData } from './record.tsx'

const taken = (payment: AnyRow): boolean => (payment.state ?? 'captured') !== 'voided'

const lineFields = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
  units: AnyRow[],
): Promise<PosField[]> => {
  const [templates, taxes] = await Promise.all([
    listOf(ctx, url, req, 'product.listTemplates', { withVariants: true }),
    listOf(ctx, url, req, 'account.listTaxes', { typeTaxUse: 'sale' }),
  ])
  const products = templates
    .filter((template) => template.saleOk)
    .flatMap((template) =>
      ((template.variants as AnyRow[] | undefined) ?? []).map((variant) => ({
        value: String(variant.id),
        label: `${String(template.name)}${variant.defaultCode ? ` · ${String(variant.defaultCode)}` : ''}`,
      })),
    )
  return [
    {
      name: 'productId',
      label: _('pos_backend.field.product'),
      kind: 'relation',
      options: products,
      required: true,
    },
    { name: 'qty', label: _('pos_backend.field.qty'), kind: 'quantity', value: '1', required: true },
    {
      name: 'productUomId',
      label: _('pos_backend.field.uom'),
      kind: 'choice',
      options: choices(units),
      required: true,
    },
    { name: 'priceUnit', label: _('pos_backend.field.priceUnit'), kind: 'amount' },
    { name: 'discount', label: _('pos_backend.field.discount'), kind: 'quantity', value: '0' },
    { name: 'taxId', label: _('pos_backend.field.tax'), kind: 'choice', options: choices(taxes, true) },
  ]
}

const paymentFields = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
  order: AnyRow,
  methods: AnyRow[],
): Promise<PosField[]> => {
  const linked = await Promise.all(
    methods.map((method) =>
      ctx
        .call(
          'pos.paymentMethodAvailable',
          { configId: order.configId, paymentMethodId: method.id },
          url,
          req,
        )
        .then((answer) => answer === true || (answer as AnyRow | null)?.ok === true)
        .catch(() => false),
    ),
  )
  return [
    {
      name: 'paymentMethodId',
      label: _('pos_backend.field.paymentMethod'),
      kind: 'choice',
      options: choices(methods.filter((_method, index) => linked[index])),
      required: true,
    },
    { name: 'amount', label: _('pos_backend.field.amount'), kind: 'amount', required: true },
    {
      name: 'reference',
      label: _('pos_backend.field.reference'),
      kind: 'text',
      help: _('pos_backend.field.referenceHelp'),
    },
  ]
}

/** One order as its page shows it. A form is described only while the order takes it from this viewer. */
export const readOrder = async (ctx: ServeContext, url: URL, req: Req, id: string, _: Translator) => {
  const order = (await ctx.call('pos.getOrder', { id }, url, req)) as AnyRow | null
  if (!order) return null
  const draft = order.state === 'draft'
  const locked = draft && Boolean(order.paymentLockId)
  const payments = ((order.payments as AnyRow[] | undefined) ?? []).filter(taken)
  const may = await allowedCommands(ctx, url, req, [
    'order.line',
    'order.buyer',
    'order.payment',
    'order.validate',
    'order.cancel',
    'order.refund',
  ])
  const takesLines = draft && !order.isRefund && may['order.line']
  const takesPayments = draft && may['order.payment']
  // TT99 C22: who buys is settled before any money is taken.
  const takesBuyer = draft && may['order.buyer'] && !order.isRefund && !locked && !payments.length
  const title = String(order.posReference)
  const back = posRecordBack(ORDERS_PATH, url)
  const [names, units, methods, customers, integration] = await Promise.all([
    customerNames(ctx, url, req, [order]),
    listOf(ctx, url, req, 'uom.listUnits'),
    payments.length || takesPayments ? listOf(ctx, url, req, 'pos.listPaymentMethods') : [],
    takesBuyer ? listOf(ctx, url, req, 'partner.listPartners') : [],
    ctx.joint(url, req, 'pos_backend:order.loyalty', { orderId: id, locale: posScopeQuery(url) }),
  ])
  const [line, payment] = await Promise.all([
    takesLines ? lineFields(ctx, url, req, _, units) : null,
    takesPayments ? paymentFields(ctx, url, req, _, order, methods) : null,
  ])
  const unitNames = namesOf(units)
  const methodNames = namesOf(methods)
  const money = (value: unknown) => formatMoney(_, value, order.currency)
  const scale = scaleOf(order.currency)
  const remaining = moneyMinor(order.amountTotal ?? 0, scale) - moneyMinor(order.amountPaid ?? 0, scale)
  const fact = (name: string, value: string) => ({ id: name, label: _(`pos_backend.field.${name}`), value })
  const data: PosOrderData = {
    lang: posLang(_),
    back,
    revision: Number(order.revision ?? 0),
    title,
    state: String(order.state),
    stateLabel: labelOf(_, 'orderState', order.state),
    facts: [
      fact('customer', names.get(String(order.partnerId)) ?? '—'),
      fact(
        'invoiceTo',
        _(`pos_backend.invoiceTo.${order.invoiceToOrganisationInForce === true ? 'organisation' : 'person'}`),
      ),
      fact(
        'buyerTax',
        _(
          order.organisationBuyer === true
            ? 'pos_backend.buyerTax.organisation'
            : order.invoiceToOrganisationInForce === true && order.partnerId
              ? 'pos_backend.buyerTax.noTaxCode'
              : 'pos_backend.buyerTax.standard',
        ),
      ),
      fact('total', money(order.amountTotal)),
      fact('paid', money(order.amountPaid)),
      ...(draft && !order.isRefund ? [fact('remaining', money(minorText(remaining, scale)))] : []),
    ],
    integration: markupOf(integration),
    locked,
    lines: ((order.lines as AnyRow[] | undefined) ?? []).map((row) => ({
      id: String(row.id),
      product: String(row.name),
      qty: formatNumber(_.locale, String(row.qty ?? 0), 3),
      uom: unitNames.get(String(row.productUomId)) ?? '—',
      price: money(row.priceUnit),
      discount: `${formatNumber(_.locale, String(row.discount ?? 0), 2)}%`,
      subtotal: money(row.priceSubtotalIncl),
    })),
    payments: payments.map((row) => ({
      id: String(row.id),
      method: methodNames.get(String(row.paymentMethodId)) ?? String(row.paymentMethodId),
      reference: String(row.reference ?? '') || '—',
      amount: money(row.amount),
    })),
    lineFields: line,
    paymentFields: payment,
    buyerFields: takesBuyer
      ? [
          {
            name: 'partnerId',
            label: _('pos_backend.field.customer'),
            kind: 'relation',
            value: String(order.partnerId ?? ''),
            options: choices(customers),
          },
          invoiceToField(_, order.invoiceToOrganisation),
        ]
      : null,
    can: {
      validate: draft && may['order.validate'],
      cancel: draft && may['order.cancel'],
      refund: may['order.refund'] && ['paid', 'done'].includes(String(order.state)) && !order.isRefund,
    },
  }
  return { data }
}
