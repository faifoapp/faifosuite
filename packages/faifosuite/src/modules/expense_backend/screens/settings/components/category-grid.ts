import { FAIFO_GRID_NO_CHANGES } from 'faifo-design'
import type { FaifoGridIslandConfig } from 'faifo-design'
import { ketGridLocale } from '../../../../sale_backend/screens/order/line-grid-labels.ts'
import type { Context } from '../shared.ts'
import { t, formId } from '../shared.ts'

export function categoryGrid(c: Context): FaifoGridIslandConfig {
  return {
    label: t(c, 'categories'),
    ...ketGridLocale(c.data.lang),
    columns: [
      { key: 'name', label: t(c, 'categoryName'), type: 'text', editable: true, width: 240 },
      {
        key: 'accountId',
        label: t(c, 'categoryAccount'),
        type: 'combobox',
        editable: true,
        options: c.data.accounts,
        width: 260,
      },
      { key: 'active', label: t(c, 'active'), type: 'checkbox', editable: true },
    ],
    rows: c.data.categories.map((row) => ({ ...row, id: String(row.id) })),
    newRows: [{ label: t(c, 'addCategory'), row: { name: '', accountId: null, active: true } }],
    removable: true,
    reorderable: true,
    readOnly: c.busy || !c.data.save,
    visibleRows: 8,
    name: 'categories',
    form: formId,
    carry: c.draft('categories', FAIFO_GRID_NO_CHANGES),
  }
}
