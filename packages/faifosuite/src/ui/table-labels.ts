import type { FaifoTableLabels } from 'faifo-design'

type Words = { t: (key: string) => string }

/** The words of a read-only table on a page or in a panel: it has no selection, sorting or pages. */
export const tableLabels = (
  c: Words,
  own: { loading: string; empty: string; emptyHint: string },
): FaifoTableLabels => ({
  region: c.t('backend.table.results'),
  selectAll: c.t('backend.table.selectAll'),
  selectRow: c.t('backend.table.selectRow'),
  sortedAscending: c.t('backend.table.sortAscending'),
  sortedDescending: c.t('backend.table.sortDescending'),
  previousPage: c.t('backend.chrome.previous'),
  nextPage: c.t('backend.chrome.next'),
  loadError: c.t('backend.collection.failed'),
  retry: c.t('backend.collection.retry'),
  loading: c.t(own.loading),
  empty: c.t(own.empty),
  emptyHint: c.t(own.emptyHint),
})
