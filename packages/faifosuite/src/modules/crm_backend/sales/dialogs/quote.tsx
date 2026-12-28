// A quote's product lines, edited in one grid: totals follow every edit.
import { DescriptionList, Notice, Stack } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../shared/kit.tsx'
import { missingSheet, sheet } from '../shared/sheet.tsx'
import { quoteNet, quoteTax, type QuoteAmounts, type TaxMode } from '../quote-math.ts'
import { attachQuoteForm, createQuoteForm, editQuoteForm } from './form.ts'
import { lineOf, linesOf, quoteGrid, type DraftLine } from './quote-lines.tsx'
import type { Subject } from './subject.ts'

/** A line states whether its price holds the tax; an older quote says so per tax rate. */
const modeOf = (k: Kit, line: QuoteAmounts, mode: string | undefined): TaxMode =>
  mode === 'included' || mode === 'excluded'
    ? mode
    : k.model.legacyTaxModes?.find((tax) => Number(tax.amount) === Number(line.tax))?.included
      ? 'included'
      : 'excluded'

const totals = (k: Kit, lines: DraftLine[], mode: string | undefined): JSXChild => {
  const { t, fmt } = k
  const subtotal = lines.reduce((total, line) => total + quoteNet(line, modeOf(k, line, mode)), 0),
    taxes = lines.reduce((total, line) => total + quoteTax(line, modeOf(k, line, mode)), 0)
  return DescriptionList({
    label: t('Tổng báo giá', 'Quote totals'),
    columns: 3,
    items: [
      { id: 'subtotal', label: t('Tạm tính', 'Subtotal'), value: fmt.money(subtotal) },
      { id: 'tax', label: t('Thuế', 'Tax'), value: fmt.money(taxes) },
      { id: 'total', label: t('Tổng cộng', 'Total'), value: fmt.money(subtotal + taxes) },
    ],
  })
}

export const quoteDialog = ({ k, detail, closeHref, live }: Subject): JSXChild => {
  const { t, model, query } = k,
    record = detail.record
  const editing =
    query.get('dialog') === 'quote-edit'
      ? detail.quotes.find((quote) => quote.id === query.get('quote'))
      : undefined
  if (query.get('dialog') === 'quote-edit' && (!editing || editing.state === 'accepted'))
    return missingSheet(
      k,
      closeHref,
      t('Không sửa được báo giá', 'This quote cannot be edited'),
      t('Báo giá đã được khách chấp nhận hoặc không tồn tại.', 'It was accepted or does not exist.'),
    )
  const lines = editing
    ? editing.lines.map((line) => ({
        product: line.product,
        quantity: String(line.quantity),
        price: String(line.price),
        discount: String(line.discount ?? 0),
        tax: String(line.tax ?? 0),
      }))
    : [lineOf(model.products[0])]
  const form = editing ? editQuoteForm : createQuoteForm
  // A quotation is checked against the order's own revision.
  const hidden: Record<string, string | number> = editing
    ? { quoteId: editing.id, quoteVersion: editing.revision ?? editing.version }
    : {}
  const options = {
    form,
    row: record,
    about: editing?.id ?? '',
    hidden,
    initial: { lines },
  }
  const key = k.specOf(options).key
  // A line keeps its product even when it is no longer offered for new ones.
  const offered = new Set(model.products.map((product) => product.id))
  const products = [
    ...model.products,
    ...(editing?.lines ?? [])
      .filter((line) => !offered.has(line.product) && offered.add(line.product))
      .map((line) => ({ id: line.product, name: line.name, price: line.price })),
  ]
  // Drawn first: it opens the session whose draft the grid shows.
  const body = k.form({
    ...options,
    label: editing ? t('Lưu phiên bản mới', 'Save new version') : t('Tạo báo giá nháp', 'Create draft quote'),
    cancelHref: closeHref,
    columns: 3,
    fields: [
      k.field('expires', t('Hiệu lực đến', 'Valid until'), editing?.expires ?? '', {
        type: 'date',
        required: true,
      }),
    ],
    body: (initial) =>
      totals(
        k,
        linesOf(k.env.forms.values(key) ?? initial),
        editing ? editing.taxPriceMode : model.taxPriceMode,
      ),
  })
  const refused = k.env.forms.errors(key).lines
  return sheet(k, {
    title: editing
      ? t(`Sửa báo giá ${editing.id}`, `Edit quote ${editing.id}`)
      : t('Tạo báo giá', 'Create quote'),
    description: `${record.name} · ${record.id}`,
    size: 'large',
    closeHref,
    body: Stack({
      items: [
        // Its place stays when it is empty, so the grid under it is not started again.
        <>
          {refused
            ? Notice({
                tone: 'danger',
                title: t('Kiểm tra dòng sản phẩm', 'Check the lines'),
                message: refused,
              })
            : null}
        </>,
        quoteGrid(k, key, products, live),
        body,
      ],
    }),
  })
}

/** Quotes of the same customer written in Sales and held by no opportunity yet. */
export const attachQuoteDialog = ({ k, detail, closeHref }: Subject): JSXChild => {
  const { t, fmt } = k
  return sheet(k, {
    title: t('Gắn báo giá có sẵn', 'Attach an existing quote'),
    description: t(
      'Báo giá của cùng khách, lập ở Bán hàng và chưa thuộc cơ hội nào.',
      'Quotes of the same customer, written in Sales and not yet on any opportunity.',
    ),
    closeHref,
    body: k.table({
      label: t('Báo giá có thể gắn', 'Quotes to attach'),
      rows: detail.attachable,
      emptyTitle: t('Không có báo giá để gắn', 'No quote to attach'),
      emptyMessage: t(
        'Khách chưa có báo giá nào lập ở Bán hàng mà chưa thuộc cơ hội.',
        'The customer has no quote from Sales that is not on an opportunity.',
      ),
      columns: [
        {
          key: 'id',
          label: t('Báo giá', 'Quote'),
          priority: 'primary',
          cell: (quote) => k.lines(quote.id, quote.date ? fmt.date(quote.date) : null),
        },
        {
          key: 'state',
          label: t('Trạng thái', 'Status'),
          cell: (quote) => k.quoteBadge(quote.state),
        },
        {
          key: 'total',
          label: t('Tổng cộng', 'Total'),
          align: 'end',
          kind: 'currency',
          cell: (quote) => k.amount(quote.total),
        },
        {
          key: 'attach',
          label: t('Thao tác', 'Action'),
          align: 'end',
          cell: (quote) =>
            k.action(attachQuoteForm, t('Gắn', 'Attach'), detail.record, quote.id, {
              orderId: quote.orderRef,
            }),
        },
      ],
    }),
  })
}
