import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { expenseFrameWords } from '../frame-words.ts'
import { expenseListProps } from './props.ts'
import { LIST_PATH } from './shared.ts'
import type { ExpensesPageData } from './shell.tsx'

/** The expense list while the client waits for it: no permission is known, so it offers no action. */
export const expensesFrame: ClientPageFrameOf<ExpensesPageData> = {
  words: expenseFrameWords,
  data: (_, url, last) => ({
    list: rowListFrame(
      expenseListProps(_, {
        read: '',
        href: frameHref(url),
        bar: rowListFrameBar(_, 'expense-filter', _('expense.search'), url),
        open: `${LIST_PATH}/{id}`,
      }),
      last?.list,
    ),
  }),
}
