// Free of server imports: a page's frame draws the same list in the client.
import type { Translator } from '@faifoapp/ketjs'
import type { RowListLabels } from './client/row-list-island.tsx'

/** The words every collection island shares, with the ones that name this collection. */
export const rowListLabels = (
  _: Translator,
  own: Pick<RowListLabels, 'empty' | 'emptyHint' | 'announce' | 'announceNone'> &
    Partial<Omit<RowListLabels, 'empty' | 'emptyHint' | 'announce' | 'announceNone'>>,
): RowListLabels => ({
  region: _('backend.table.results'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
  sortedAscending: _('backend.table.sortAscending'),
  sortedDescending: _('backend.table.sortDescending'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  loading: _('backend.relation.loading'),
  loadError: _('backend.collection.failed'),
  retry: _('backend.collection.retry'),
  range: _('backend.collection.range'),
  pages: _('backend.collection.pages'),
  previous: _('backend.chrome.previous'),
  next: _('backend.chrome.next'),
  failed: _('backend.collection.failed'),
  offline: _('backend.collection.offline'),
  retryHint: _('backend.collection.retryHint'),
  deniedTitle: _('backend.collection.deniedTitle'),
  deniedMessage: _('backend.collection.deniedMessage'),
  noMatch: _('backend.collection.noMatch'),
  noMatchQuery: _('backend.collection.noMatchQuery'),
  noMatchHint: _('backend.collection.noMatchHint'),
  clearFilters: _('backend.collection.clearFilters'),
  sortAsc: _('backend.collection.sortAsc'),
  sortDesc: _('backend.collection.sortDesc'),
  columns: _('backend.table.columns'),
  ...own,
})
