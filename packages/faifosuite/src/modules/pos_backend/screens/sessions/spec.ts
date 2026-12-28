import { defineRowList } from '../../../backend/row-list.ts'
import { SESSION_STATES } from './columns.ts'

export const posSessionListSearch = defineRowList({
  key: 'pos.sessions',
  searchable: [{ key: 'name' }, { key: 'configName' }],
  filterable: [
    { key: 'name', label: 'pos_backend.field.session', type: 'text' },
    { key: 'configName', label: 'pos_backend.field.config', type: 'text' },
    { key: 'state', label: 'pos_backend.field.state', type: 'selection', choices: SESSION_STATES },
    { key: 'startDay', label: 'pos_backend.field.startAt', type: 'date' },
  ],
  groupable: [
    { key: 'state', label: 'pos_backend.field.state' },
    { key: 'configName', label: 'pos_backend.field.config' },
  ],
  sortable: [
    { key: 'name', label: 'pos_backend.field.session' },
    { key: 'startAt', label: 'pos_backend.field.startAt' },
  ],
  presets: SESSION_STATES.map((state) => ({
    key: state,
    label: `pos_backend.sessionState.${state}`,
    group: 'state',
    match: (row: Record<string, unknown>) => row.state === state,
  })),
  defaultSort: [{ key: 'startAt', dir: 'desc' }],
})
