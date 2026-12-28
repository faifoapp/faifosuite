import type { WorkList } from '../../../mail_backend/screens/shared/work-list-shape.ts'
import { activityColumns, activityRow } from './components/columns.ts'
import { ACTIVITIES_MARKER, ACTIVITIES_PATH, ACTIVITIES_READ_PATH, ACTIVITY_KIND } from './paths.ts'

export const activityList: WorkList = {
  path: ACTIVITIES_PATH,
  readPath: ACTIVITIES_READ_PATH,
  marker: ACTIVITIES_MARKER,
  kind: ACTIVITY_KIND,
  fn: 'activity.searchMine',
  facet: {
    param: 'includeDone',
    options: [
      { id: 'open', value: null, label: 'activity_backend.filter.open' },
      { id: 'all', value: 'true', label: 'activity_backend.filter.all' },
    ],
    widest: 'true',
    input: (value) => ({ includeDone: value === 'true' }),
  },
  words: {
    search: 'activity_backend.search',
    placeholder: 'activity_backend.placeholder',
    filter: 'activity_backend.filter.label',
  },
  labels: (_) => ({
    empty: _('activity_backend.empty'),
    emptyHint: _('activity_backend.emptyHint'),
    announce: _('activity_backend.announce'),
    announceNone: _('activity_backend.noMatch'),
    noMatch: _('activity_backend.noMatch'),
    noMatchHint: _('activity_backend.noMatchHint'),
    clearFilters: _('activity_backend.filter.showAll'),
  }),
  columns: activityColumns,
  row: activityRow,
}
