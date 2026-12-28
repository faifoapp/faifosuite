// What a list of the module is before any row is read. Free of server imports: the page's frame draws
// the same list in the client.
import type { Translator } from '@faifoapp/ketjs'
import type { RowListColumn, RowListProps } from '../../../ui/client/row-list-island.tsx'
import { frameLanguage } from '../../../ui/row-list-frame.ts'
import { rowListLabels } from '../../../ui/row-list-labels.ts'
import type { PosCollection } from '../navigation.ts'
import type { PosGuide } from './help.tsx'

export type PosListView = {
  path: PosCollection
  /** Message group of the title and of the empty and announced words. */
  words: 'orders' | 'sessions' | 'configs' | 'methods'
  guide: PosGuide
  columns: (_: Translator) => RowListColumn[]
  /** Whether a row has a page of its own. */
  opens: boolean
}

export const posListName = (view: PosListView): string => `pos-${view.words}-filter`

/** The list's props. `creates` are the pages this viewer may create from here, the main one last. */
export const posListProps = (
  _: Translator,
  view: PosListView,
  own: Pick<RowListProps, 'href' | 'initial' | 'controls'> & {
    scope: string
    creates?: ReadonlyArray<{ label: string; page: string }>
  },
): RowListProps => {
  const words = (key: string) => _(`pos_backend.${view.words}.${key}`)
  const creates = own.creates ?? []
  const main = creates.at(-1)
  return {
    read: `${view.path}/read${own.scope}`,
    href: own.href,
    initial: own.initial,
    marker: `pos-${view.words}-list`,
    lang: frameLanguage(_),
    columns: view.columns(_),
    labels: rowListLabels(_, {
      empty: words('empty'),
      emptyHint: words('emptyHint'),
      announce: words('announce'),
      announceNone: words('empty'),
      ...(main ? { create: main.label } : {}),
    }),
    controls: own.controls,
    open: view.opens ? { kind: 'page', path: `${view.path}/{id}${own.scope}` } : { kind: 'none' },
    // Links of the list itself, so the page they open returns to the filters shown at the click. An
    // empty list offers the main one too.
    headerLinks: creates.map((create) => ({
      ...create,
      variant: create === main ? ('primary' as const) : ('secondary' as const),
    })),
    chooseColumns: true,
  }
}
