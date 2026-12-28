// What a work list looks like, with nothing that reads it: its page and the frame shown before the page
// answers draw from the same description.
import type { Row, Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { RowListColumn, RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { frameHref, rowListFrame } from '../../../../ui/row-list-frame.ts'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'

/** What a row is drawn with besides itself. */
export type RowWords = { _: Translator; timeZone: string }

export type WorkList = {
  path: string
  readPath: string
  marker: string
  kind: string
  /** The function that reads the list; whoever may call it may open the page. */
  fn: string
  /** The address's one choice: `null` is the default the address leaves out. */
  facet: {
    param: string
    options: { id: string; value: string | null; label: string }[]
    /** The value that hides nothing, which clearing goes back to. */
    widest: string | null
    input: (value: string | null) => Row
  }
  /** Message keys. */
  words: { search: string; placeholder: string; filter: string }
  labels: (_: Translator) => Parameters<typeof rowListLabels>[1]
  columns: (_: Translator) => RowListColumn[]
  row: (row: Row, words: RowWords) => FaifoTableRow
}

export const workListShape = (
  list: WorkList,
  _: Translator,
  { href, read }: { href: string; read: string },
): RowListProps => ({
  href,
  read,
  controls: {
    kind: 'search',
    label: _(list.words.search),
    placeholder: _(list.words.placeholder),
    submitLabel: _('backend.chrome.searchFacet'),
    facets: {
      param: list.facet.param,
      label: _(list.words.filter),
      options: list.facet.options.map((option) => ({ ...option, label: _(option.label) })),
    },
  },
  marker: list.marker,
  lang: _.locale === 'en' ? 'en' : 'vi',
  columns: list.columns(_),
  labels: rowListLabels(_, list.labels(_)),
  open: { kind: 'record', record: list.kind },
  chooseColumns: true,
})

export const workListFrame = (list: WorkList, _: Translator, url: URL, last?: RowListProps): RowListProps =>
  rowListFrame(workListShape(list, _, { href: frameHref(url), read: '' }), last)
