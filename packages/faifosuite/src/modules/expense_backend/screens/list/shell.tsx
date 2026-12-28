import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { ListPage, shell } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { ExpenseHelp } from '../help.tsx'

export type ExpensesPageData = { list: RowListProps }

export function expensesScreen(_: Translator, frame: Frame, data: ExpensesPageData) {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const parts = rowListIslands(data.list)
  return shell(
    _,
    _('expense.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('expense.title')}
        headerActions={parts.header ?? undefined}
        controls={parts.controls}
        body={parts.body}
        footer={parts.footer}
      />
      <ExpenseHelp lang={lang} />
    </>,
    {
      ...frame,
      chrome: null,
      topbar: false,
      ...(frame.applications
        ? { applications: { ...frame.applications, helpLabel: HELP[lang].trigger } }
        : {}),
    },
  )
}
