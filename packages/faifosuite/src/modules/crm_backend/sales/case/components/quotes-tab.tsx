// The quotes of a record, the one being read, and the orders they became.
import { ActionGroup, DescriptionList, LinkButton, Stack, Surface } from 'faifo-design'
import { iconPlus } from 'faifo-design/icons'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { acceptQuoteForm } from '../../dialogs/form.ts'
import type { Kit } from '../../shared/kit.tsx'
import type { CaseDetail, Quote } from '../../shared/types.ts'

const quoteList = (k: Kit, detail: CaseDetail, chosen: Quote | undefined): JSXChild => {
  const { t, fmt, words } = k,
    opportunity = detail.record.kind === 'opportunity'
  return k.table({
    title: t('Báo giá', 'Quotes'),
    ...(detail.editable && opportunity
      ? {
          actions: ActionGroup({
            actions: k.present<JSXChild>([
              // Quotes the customer was given in Sales, when the company lets an opportunity hold them.
              detail.quotePolicy === 'attach'
                ? LinkButton({
                    label: t('Gắn báo giá có sẵn', 'Attach an existing quote'),
                    href: k.here({ dialog: 'quote-attach' }),
                    variant: 'tertiary',
                  })
                : null,
              LinkButton({
                label: t('Tạo báo giá', 'Create quote'),
                href: k.here({ dialog: 'quote-create' }),
                variant: 'tertiary',
                icon: iconPlus,
              }),
            ]),
          }),
        }
      : {}),
    label: t('Báo giá của hồ sơ', "The record's quotes"),
    rows: detail.quotes,
    rowHref: (quote) => k.here({ quote: quote.id }),
    currentRow: chosen?.id ?? null,
    columns: [
      {
        key: 'id',
        label: t('Báo giá', 'Quote'),
        priority: 'primary',
        cell: (quote) => k.lines(quote.id, `${t('Lần sửa', 'Revision')} ${quote.version}`),
      },
      { key: 'state', label: t('Trạng thái', 'Status'), cell: (quote) => k.quoteBadge(quote.state) },
      {
        key: 'total',
        label: t('Tổng cộng', 'Total'),
        align: 'end',
        kind: 'currency',
        cell: (quote) => k.amount(quote.total),
      },
      {
        key: 'expires',
        label: t('Hiệu lực đến', 'Valid until'),
        priority: 'secondary',
        cell: (quote) => fmt.date(quote.expires),
      },
      {
        key: 'sent',
        label: t('Ngày gửi', 'Sent'),
        priority: 'tertiary',
        cell: (quote) =>
          quote.sentAt
            ? k.lines(
                fmt.date(quote.sentAt),
                quote.lastSend ? (words.sendChannel[quote.lastSend.channel] ?? quote.lastSend.channel) : null,
              )
            : '—',
      },
    ],
    emptyTitle: t('Chưa có báo giá', 'No quotes yet'),
    emptyMessage: opportunity
      ? t('Tạo báo giá từ sản phẩm để gửi khách.', 'Create a quote from products to send the customer.')
      : t('Chuyển lead thành cơ hội để báo giá.', 'Convert the lead to an opportunity to quote.'),
  })
}

const quoteActions = (k: Kit, detail: CaseDetail, quote: Quote): JSXChild => {
  const { t } = k
  if (!detail.editable || !['draft', 'sent'].includes(quote.state)) return undefined
  const draft = quote.state === 'draft'
  return ActionGroup({
    actions: k.present<JSXChild>([
      LinkButton({
        label: draft ? t('Gửi báo giá', 'Send quote') : t('Gửi lại', 'Send again'),
        href: k.here({ dialog: 'quote-send', quote: quote.id }),
        variant: draft ? 'primary' : 'secondary',
      }),
      draft
        ? null
        : k.action(
            acceptQuoteForm,
            t('Khách chấp nhận · tạo đơn', 'Accepted · create order'),
            detail.record,
            quote.id,
            { quoteId: quote.id, quoteVersion: quote.revision ?? quote.version },
            'primary',
          ),
      LinkButton({
        label: t('Sửa báo giá', 'Edit quote'),
        href: k.here({ dialog: 'quote-edit', quote: quote.id }),
        variant: 'secondary',
      }),
    ]),
  })
}

/** What became of the quote, and where it last went, so whoever opens it knows what the customer has. */
const quoteStory = (k: Kit, detail: CaseDetail, quote: Quote): string => {
  const { t, fmt, words } = k,
    order = detail.orders.find((one) => one.id === quote.orderId),
    sent = quote.lastSend
  return k
    .present([
      ...(quote.orderId
        ? [
            `${t('Đơn', 'Order')} ${quote.orderId}`,
            order && (words.orderState[order.state] ?? order.state),
            order && (words.payment[order.payment] ?? order.payment),
          ]
        : [
            words.quoteState[quote.state] ?? quote.state,
            `${t('hiệu lực đến', 'valid until')} ${fmt.fullDate(quote.expires)}`,
          ]),
      sent &&
        (sent.channel === 'hand'
          ? `${t('Trao tận tay', 'Handed over')} ${fmt.date(sent.at)}`
          : `${t('Gửi qua', 'Sent by')} ${words.sendChannel[sent.channel] ?? sent.channel} ${t('tới', 'to')} ${sent.recipient} · ${fmt.date(sent.at)}`),
    ])
    .join(' · ')
}

const quoteDetail = (k: Kit, detail: CaseDetail, quote: Quote): JSXChild => {
  const { t, fmt } = k
  const figure = (
    key: 'quantity' | 'price' | 'discount' | 'tax',
    label: string,
    show: (value: number) => string,
  ) => ({
    key,
    label,
    align: 'end' as const,
    ...(key === 'discount' || key === 'tax' ? { priority: 'secondary' as const } : {}),
    cell: (line: Quote['lines'][number]) => show(line[key] ?? 0),
  })
  return Surface({
    title: `${t('Chi tiết', 'Details')} ${quote.id}`,
    description: quoteStory(k, detail, quote),
    actions: quoteActions(k, detail, quote),
    body: Stack({
      items: [
        k.table({
          label: t(`Dòng sản phẩm của ${quote.id}`, `Product lines of ${quote.id}`),
          rows: quote.lines.map((line, index) => ({ ...line, id: `${quote.id}-${index}` })),
          columns: [
            {
              key: 'name',
              label: t('Sản phẩm', 'Product'),
              priority: 'primary',
              wrap: true,
              cell: (line) => line.name,
            },
            figure('quantity', t('SL', 'Qty'), fmt.number),
            figure('price', t('Đơn giá', 'Unit price'), fmt.money),
            figure('discount', t('CK', 'Disc.'), (value) => `${value}%`),
            figure('tax', t('Thuế', 'Tax'), (value) => `${value}%`),
            {
              key: 'net',
              label: t('Thành tiền', 'Net'),
              align: 'end',
              kind: 'currency',
              cell: (line) => k.amount(line.net),
            },
          ],
        }),
        DescriptionList({
          label: t('Tổng báo giá', 'Quote totals'),
          columns: 3,
          items: [
            { id: 'subtotal', label: t('Tạm tính', 'Subtotal'), value: fmt.money(quote.subtotal) },
            { id: 'tax', label: t('Thuế', 'Tax'), value: fmt.money(quote.taxAmount) },
            { id: 'total', label: t('Tổng cộng', 'Total'), value: fmt.money(quote.total) },
          ],
        }),
      ],
    }),
  })
}

const orders = (k: Kit, detail: CaseDetail): JSXChild => {
  const { t, words } = k
  return k.table({
    title: t('Đơn hàng', 'Orders'),
    label: t('Đơn hàng của hồ sơ', "The record's orders"),
    rows: detail.orders,
    columns: [
      {
        key: 'id',
        label: t('Đơn', 'Order'),
        priority: 'primary',
        cell: (order) => k.lines(order.id, order.quoteId ? `${t('Từ', 'From')} ${order.quoteId}` : null),
      },
      {
        key: 'total',
        label: t('Giá trị', 'Value'),
        align: 'end',
        kind: 'currency',
        cell: (order) => k.amount(order.total),
      },
      {
        key: 'state',
        label: t('Giao hàng', 'Delivery'),
        cell: (order) => k.badge(words.orderState[order.state] ?? order.state, words.orderTone[order.state]),
      },
      {
        key: 'payment',
        label: t('Thanh toán', 'Payment'),
        cell: (order) =>
          k.badge(
            words.payment[order.payment] ?? order.payment,
            order.payment === 'paid' ? 'positive' : 'warning',
          ),
      },
    ],
    emptyTitle: t('Chưa có đơn hàng', 'No orders yet'),
    emptyMessage: t(
      'Đơn được tạo khi khách chấp nhận báo giá.',
      'An order is created when the customer accepts a quote.',
    ),
  })
}

export const quotesTab = (k: Kit, detail: CaseDetail): JSXChild => {
  const chosen = detail.quotes.find((quote) => quote.id === k.query.get('quote')) ?? detail.quotes[0]
  return Stack({
    items: k.present<JSXChild>([
      quoteList(k, detail, chosen),
      chosen ? quoteDetail(k, detail, chosen) : null,
      orders(k, detail),
    ]),
  })
}
