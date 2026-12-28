import type { ProductListAnswer, ProductListRow } from './list/types.ts'
import type { TemplateModalData } from './template/types.ts'
import type { VariantPageData } from './variant/types.ts'
import type { VariantAnswer, VariantRow } from './variants/types.ts'

export const productCachePolicy = {
  namespace: 'product.catalogue',
  version: 1,
  ttlMs: 2 * 60_000,
  maxEntries: 24,
  maxBytes: 512 * 1024,
}

const pick = <Row, Key extends keyof Row>(row: Row, keys: readonly Key[]): Pick<Row, Key> =>
  Object.fromEntries(keys.map((key) => [key, row[key]])) as Pick<Row, Key>

const templateRow = (row: ProductListRow) =>
  pick(row, [
    'id',
    'name',
    'type',
    'code',
    'listPrice',
    'fromPrice',
    'priceVaries',
    'saleOk',
    'purchaseOk',
    'active',
    'variants',
  ])

const variantRow = (row: VariantRow) =>
  pick(row, ['id', 'templateId', 'code', 'name', 'values', 'type', 'price', 'active'])

export function productListProjection(answer: ProductListAnswer) {
  // Membership and order may reveal availability even after the quantity column is removed.
  if (
    answer.groups ||
    answer.query.presets.includes('outOfStock') ||
    answer.query.sort.some(({ key }) => key === 'available')
  )
    return null
  return {
    ...pick(answer, ['total', 'page', 'pages', 'pageSize', 'isEmpty']),
    rows: answer.rows.map(templateRow),
  }
}

export const variantListProjection = (answer: VariantAnswer) => ({
  ...pick(answer, ['total', 'page', 'pages', 'isEmpty']),
  rows: answer.rows.map(variantRow),
})

export const templateProjection = ({ record, lang }: TemplateModalData) => ({
  lang,
  record: pick(record, ['id', 'name', 'active', 'saleOk', 'purchaseOk']),
})

export const variantProjection = ({ record, templateName, lang }: VariantPageData) => ({
  lang,
  templateName,
  record: {
    ...pick(record, ['id', 'templateId', 'name', 'defaultCode', 'active']),
    values: record.values?.slice(0, 16).map((value) => pick(value, ['attribute', 'value'])),
  },
})
