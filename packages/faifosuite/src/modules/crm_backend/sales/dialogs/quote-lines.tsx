// The product lines of an open quote as one editable grid. The form's session owns the draft: the grid
// writes every edit into it and is filled from it, so a redraw, a refusal or a newer version keeps both alike.
import { RelatedIsland } from '../../../../ui/client/crm-sales-markup.tsx'
import { FaifoGridPlaceholder } from 'faifo-design'
import type { FaifoGridApi, FaifoGridIslandConfig, FaifoGridRow } from 'faifo-design'
import type { FormValues, JSXChild } from '@faifoapp/ketjs-view'
import { ketGridLocale } from '../../../../ui/ket-grid-locale.ts'
import type { FormHost } from '../shared/form-host.ts'
import type { Kit } from '../shared/kit.tsx'
import type { Mounted } from '../shared/screen-island.tsx'
import type { Product } from '../shared/types.ts'

const parts = ['product', 'quantity', 'price', 'discount', 'tax'] as const
export type DraftLine = Record<(typeof parts)[number], string>

export const lineOf = (product: Product | undefined): DraftLine => ({
  product: product?.id ?? '',
  quantity: '1',
  price: String(product?.price ?? 0),
  discount: '0',
  tax: '8',
})
export const linesOf = (values: FormValues | null | undefined): DraftLine[] =>
  (values?.lines as DraftLine[] | undefined) ?? []

const rowOf = (line: DraftLine) => ({
  product: line.product || null,
  ...Object.fromEntries(
    parts.slice(1).map((part) => [part, line[part] === '' ? null : Number(line[part])] as const),
  ),
})
const lineFrom = (row: FaifoGridRow) =>
  Object.fromEntries(parts.map((part) => [part, String(row[part] ?? '')])) as DraftLine

const gridConfig = (k: Kit, products: readonly Product[]): FaifoGridIslandConfig => {
  const { t, fmt } = k
  const percent = { type: 'number', editable: true, required: true, min: 0, max: 100, width: 112 } as const
  return {
    label: t('Sản phẩm của báo giá', 'Quote products'),
    ...ketGridLocale(k.lang),
    columns: [
      {
        key: 'product',
        label: t('Sản phẩm', 'Product'),
        type: 'select',
        editable: true,
        required: true,
        options: products.map((product) => ({
          value: product.id,
          label: product.name,
          description: fmt.money(product.price),
        })),
        // A product brings its own price.
        sets: Object.fromEntries(products.map((product) => [product.id, { price: product.price }])),
        width: 220,
        grow: 1,
      },
      {
        key: 'quantity',
        label: t('Số lượng', 'Quantity'),
        type: 'number',
        editable: true,
        required: true,
        min: 1,
        max: 10_000,
        width: 96,
      },
      {
        key: 'price',
        label: t('Đơn giá', 'Unit price'),
        type: 'money',
        editable: true,
        required: true,
        min: 0,
        max: 1e12,
        width: 136,
      },
      { ...percent, key: 'discount', label: t('Chiết khấu (%)', 'Discount (%)') },
      { ...percent, key: 'tax', label: t('Thuế (%)', 'Tax (%)') },
      {
        key: 'amount',
        label: t('Thành tiền', 'Amount'),
        type: 'money',
        compute: { multiply: ['quantity', 'price'], percentOff: 'discount' },
        width: 144,
      },
    ],
    // Filled from the form's draft once the grid is ready.
    rows: [],
    newRows: [{ label: t('Thêm sản phẩm', 'Add product'), row: rowOf(lineOf(products[0])) }],
    removable: true,
    visibleRows: 6,
    // Edits are heard through this field; it stays outside the form, which sends the session's lines.
    name: 'quote-lines',
  }
}

/** The grid's place, named by its form. Its island starts beside a mounted page; until then it shows loading. */
export const quoteGrid = (k: Kit, formKey: string, products: readonly Product[], live: boolean): JSXChild =>
  live ? (
    <RelatedIsland island="backend.ket-grid" data={{ id: formKey, config: gridConfig(k, products) }} />
  ) : (
    FaifoGridPlaceholder({ label: k.t('Đang tải các dòng…', 'Loading lines…'), rows: 4 })
  )

type Shown = { grid: FaifoGridApi; key: string; host: Element; errors: string }

/** Keeps the grid on screen and the draft of its form alike. */
export const quoteLines = (forms: FormHost) => {
  let shown: Shown | null = null
  /** A send is out: the first line it is refused for takes the focus. */
  let sent = false
  let ids = 0

  const settle = () => {
    if (!shown) return
    if (!shown.host.isConnected) {
      shown = null
      return
    }
    const { grid, key } = shown
    const draft = forms.peek(key)
    if (!draft) return
    const lines = linesOf(draft)
    if (JSON.stringify(lines) !== JSON.stringify(grid.rows().map(lineFrom))) {
      grid.setRows(lines.map((line) => ({ id: `line-${++ids}`, ...rowOf(line) })))
      shown.errors = ''
    }
    const rows = grid.rows()
    const cells: Record<string, Record<string, string>> = {}
    for (const [name, words] of Object.entries(forms.errors(key))) {
      const [, part, index] = name.match(/^([a-z]+)-(\d+)$/) ?? []
      const row = part && parts.some((one) => one === part) ? rows[Number(index)] : undefined
      if (row) (cells[String(row.id)] ??= {})[part!] = words
    }
    const errors = JSON.stringify(cells)
    if (errors === (shown.errors || '{}')) return
    shown.errors = errors
    grid.setErrors(cells)
    const first = Object.entries(cells)[0]
    if (sent && first) {
      sent = false
      grid.focusCell(first[0], Object.keys(first[1])[0]!)
    }
  }

  return {
    mount: ({ root, lifetime }: Mounted) => {
      root.addEventListener(
        'faifo:grid-ready',
        (event) => {
          const host = event.target
          if (!(host instanceof Element) || !host.closest('ket-island[data-crm-related]')) return
          const { grid } = (event as CustomEvent<{ grid: FaifoGridApi }>).detail
          shown = { grid, key: host.id, host, errors: '' }
          settle()
        },
        { signal: lifetime },
      )
      root.addEventListener(
        'input',
        (event) => {
          if (!shown || !(event.target instanceof HTMLInputElement) || event.target.name !== 'quote-lines')
            return
          forms.set(shown.key, 'lines', shown.grid.rows().map(lineFrom))
          // A form waiting for its answer takes no edits: the grid shows what was sent.
          settle()
        },
        { signal: lifetime },
      )
      root.addEventListener(
        'submit',
        (event) => {
          if (!shown || !(event.target instanceof Element) || forms.keyOf(event.target) !== shown.key) return
          const [wrong] = shown.grid.validate()
          sent = !wrong
          if (!wrong) return
          event.preventDefault()
          event.stopImmediatePropagation()
          shown.grid.focusCell(wrong.id, wrong.key)
        },
        { capture: true, signal: lifetime },
      )
      // The dialog hears Escape before the grid does, and gives way to a layer open inside it: a cell being
      // written is one for as long as the key travels.
      window.addEventListener(
        'keydown',
        (event) => {
          if (!shown || event.key !== 'Escape' || !(event.target instanceof Element)) return
          if (!event.target.matches('[data-ui="fg-editor"]') || !shown.host.contains(event.target)) return
          const layer = document.createElement('div')
          layer.dataset.ui = 'popover'
          layer.classList.add('fd-popover')
          layer.dataset.open = 'true'
          layer.hidden = true
          shown.host.append(layer)
          setTimeout(() => layer.remove())
        },
        { capture: true, signal: lifetime },
      )
      lifetime.addEventListener('abort', () => (shown = null), { once: true })
    },
    /** After each drawing of the page. */
    settle,
  }
}
