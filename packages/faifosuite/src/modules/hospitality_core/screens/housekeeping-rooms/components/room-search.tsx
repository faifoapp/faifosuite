// The board's search: which parts of the address a new search keeps, and which it starts over.
import type { Translator } from '@faifoapp/ketjs'
import { ListSearchForm } from '../../../../../ui/list-search-form.tsx'
import { recordModalClosedHref } from '../../../../../ui/record-islands.tsx'
import { pageUrl } from '../../room-operations/work.ts'

/** What a new search starts over: the last one, its page, and what was open on the board. */
const DROPPED = ['q', 'page', 'peek', 'dialog', 'kind']

export const roomSearch = (_: Translator, address: string, value: string) => {
  const { pathname, searchParams } = pageUrl(recordModalClosedHref(address))
  return (
    <ListSearchForm
      id="board-search"
      action={pathname}
      keep={[...searchParams].filter(([name]) => !DROPPED.includes(name))}
      value={value}
      label={_('hospitality_core.board.search')}
      submitLabel={_('hospitality_core.board.searchAction')}
    />
  )
}
