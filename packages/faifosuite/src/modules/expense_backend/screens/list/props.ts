// How the expense list looks and what its rows open, for the server page and the browser's frame.
import type { Translator } from '@faifoapp/ketjs'
import type { SearchFilterConfig } from 'faifo-design'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import { expenseColumns } from './columns.ts'
import { LIST_PATH } from './shared.ts'

export const expenseListProps = (
  _: Translator,
  at: { read: string; href: string; bar: SearchFilterConfig; open: string; create?: string | null },
): RowListProps => ({
  read: at.read,
  href: at.href,
  marker: 'expense-list',
  lang: _.locale,
  columns: expenseColumns(_),
  labels: rowListLabels(_, {
    empty: _('expense.empty'),
    emptyHint: _('expense.emptyHint'),
    announce: _('expense.announce'),
    announceNone: _('expense.announceNone'),
  }),
  controls: { kind: 'bar', config: at.bar },
  open: { kind: 'page', path: at.open, returnPath: LIST_PATH },
  chooseColumns: true,
  // The link follows the list, so a new expense returns to the query on screen.
  ...(at.create
    ? { headerLinks: [{ label: _('expense.create'), variant: 'primary' as const, page: at.create }] }
    : {}),
})
