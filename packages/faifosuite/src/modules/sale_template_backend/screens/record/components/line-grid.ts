import { FAIFO_GRID_NO_CHANGES } from 'faifo-design'
import type { FaifoGridIslandConfig } from 'faifo-design'
import { ketGridLocale } from '../../../../sale_backend/screens/order/line-grid-labels.ts'
import type { Context } from '../shared.ts'
import { t, kind, formId } from '../shared.ts'

export function templateGrid(c: Context): FaifoGridIslandConfig {
  const productOptions = c.data.products.map((row) => ({
    value: String(row.id),
    label: String(row.defaultCode || row.displayName || row.id),
  }))
  return {
    label: t(c, 'lines'),
    ...ketGridLocale(c.data.lang),
    kindField: 'displayType',
    fullWidthKey: 'name',
    columns: [
      {
        key: 'productId',
        label: t(c, 'product'),
        type: 'combobox',
        editable: true,
        options: productOptions,
        width: 180,
        resets: ['productUomId'],
        search: {
          listFunction: 'sale_template.searchProducts',
          listInput: { kind: kind(c) },
          labelField: 'defaultCode',
          labelFallbackField: 'name',
          descriptionField: 'name',
          setsFrom: { productUomId: 'uomId' },
        },
      },
      { key: 'name', label: t(c, 'description'), type: 'text', editable: true, width: 260 },
      {
        key: 'productUomId',
        label: t(c, 'unit'),
        type: 'combobox',
        editable: true,
        options: c.data.units.map((row) => ({ value: String(row.id), label: String(row.name) })),
      },
      { key: 'productUomQty', label: t(c, 'quantity'), type: 'number', editable: true },
      ...(kind(c) === 'quotation'
        ? [{ key: 'optional', label: t(c, 'optional'), type: 'checkbox' as const, editable: true }]
        : []),
    ],
    rows: c.data.record.lines.map((row) => ({
      ...row,
      id: String(row.id),
      productUomQty: Number(row.productUomQty),
    })),
    newRows: [
      {
        label: t(c, 'addProduct'),
        row: {
          productId: null,
          productUomId: null,
          productUomQty: 1,
          name: '',
          displayType: null,
          optional: false,
        },
      },
      ...(kind(c) === 'quotation'
        ? [{ label: t(c, 'addHeading'), row: { displayType: 'section', name: '', productUomQty: 0 } }]
        : []),
      { label: t(c, 'addNote'), row: { displayType: 'note', name: '', productUomQty: 0 } },
    ],
    removable: true,
    reorderable: true,
    readOnly: c.busy || !c.data.save,
    visibleRows: 6,
    name: 'lines',
    form: formId,
    carry: c.draft('lines', FAIFO_GRID_NO_CHANGES),
  }
}
