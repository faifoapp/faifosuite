import type { Translator } from '@faifoapp/ketjs'
import type { SearchFilterConfig, SearchFilterLabels } from 'faifo-design'
import type { RowListProps } from './client/row-list-island.tsx'

/** The search bar of a list whose page has not answered: its place, its name, the text
 * in force and the filters the address names. */
export const rowListFrameBar = (
  _: Translator,
  name: string,
  placeholder: string,
  url: URL,
  chips: readonly string[] = [],
): SearchFilterConfig => ({
  name,
  size: 'compact',
  query: url.searchParams.get('q') ?? '',
  facets: chips.map((label) => ({ id: label, type: 'filter', label })),
  filters: [],
  groupBy: [],
  favorites: [],
  customFilterFields: [],
  customFilters: [],
  // The frame is inert, so the words of its menus are never read; the page brings them.
  labels: {
    searchLabel: placeholder,
    searchPlaceholder: placeholder,
    toggleLabel: _('backend.search.toggle'),
    clearFilters: _('backend.search.clearFilters'),
  } as SearchFilterLabels,
})

/**
 * A list as it stands before its page answers: headings and a loading table, with no rows, no record to
 * open, nothing to select and nowhere to read. `last` is the list this window showed before; its
 * columns include the ones the reader's permissions add, so the table keeps its widths.
 */
export const rowListFrame = (list: RowListProps, last?: RowListProps): RowListProps => ({
  ...list,
  read: '',
  initial: undefined,
  selection: null,
  createHref: null,
  columns: last?.columns ?? list.columns,
})

/** The list's own URL, as the frame's islands show it. */
export const frameHref = (url: URL): string => `${url.pathname}${url.search}`

export const frameLanguage = (_: Translator): 'vi' | 'en' => (_.locale === 'en' ? 'en' : 'vi')
