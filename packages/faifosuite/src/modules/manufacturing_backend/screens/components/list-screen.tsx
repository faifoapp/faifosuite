import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { collectionActions, ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'

/** A Manufacturing list as its route and the client router draw it, from the same prepared props. */
export const listScreen = (
  _: Translator,
  frame: Frame,
  options: {
    title: string
    list: RowListProps
    create?: { label: string; href: string | null }
    help: JSXChild
  },
): TemplateResult => {
  const { create } = options
  // Create follows the list's query, so its Cancel returns to the list as it was filtered.
  const islands = rowListIslands(
    create?.href
      ? { ...options.list, headerLinks: [{ label: create.label, page: create.href, variant: 'primary' }] }
      : options.list,
  )
  return shell(
    _,
    options.title,
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={options.title}
        controls={islands.controls}
        headerActions={islands.header ?? undefined}
        actions={collectionActions(_, frame)}
        footer={islands.footer}
        body={islands.body}
      />
      {options.help}
    </>,
    { ...frame, chrome: null, topbar: false },
  )
}
