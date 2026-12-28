import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import { ketGridLocale } from '../../../../ui/ket-grid-locale.ts'
import { editGridControl } from '../../../backend/edit-grid.ts'
import type { Req } from '../../page.ts'
import { accountOptions } from '../../relation-control.ts'
import type { AnyRow } from '../../route-kit.ts'

/** One row per source line, entered or pasted from a spreadsheet; `carry` is what a refused form held. */
export const openingLinesGrid = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
  accounts: AnyRow[],
  carry: string | undefined,
): Promise<string> => {
  const amount = (key: 'debit' | 'credit') => ({
    key,
    label: _(`account_backend.field.${key}`),
    type: 'number' as const,
    editable: true,
    min: 0,
    fractionDigits: 2,
    align: 'end' as const,
    footer: 'sum' as const,
    width: 112,
  })
  const grid = await editGridControl(ctx, url, req, 'opening-lines', {
    name: 'lines',
    label: _('account_backend.opening.sourceLines'),
    ...ketGridLocale(_.locale === 'en' ? 'en' : 'vi'),
    rows: [],
    carry: carry ?? null,
    newRow: { sourceKey: '', accountId: '', description: '', debit: null, credit: null },
    columns: [
      {
        key: 'sourceKey',
        label: _('account_backend.opening.sourceKey'),
        type: 'text',
        editable: true,
        required: true,
        width: 104,
      },
      {
        key: 'accountId',
        label: _('account_backend.field.accountId'),
        type: 'combobox',
        editable: true,
        required: true,
        width: 176,
        options: accountOptions(accounts),
        search: { listFunction: 'account.listAccounts', labelField: 'code', descriptionField: 'name' },
      },
      {
        key: 'description',
        label: _('account_backend.field.name'),
        type: 'text',
        editable: true,
        required: true,
        grow: 1,
        width: 160,
      },
      amount('debit'),
      amount('credit'),
    ],
  })
  return renderToString(html`${grid}`)
}
