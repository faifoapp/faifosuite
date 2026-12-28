import { defineRowList } from '../../../backend/row-list.ts'

export const posMethodListSearch = defineRowList({
  key: 'pos.payment-methods',
  searchable: [{ key: 'name' }, { key: 'journalName' }],
  filterable: [
    { key: 'name', label: 'pos_backend.field.name', type: 'text' },
    { key: 'journalName', label: 'pos_backend.field.journal', type: 'text' },
    { key: 'isCash', label: 'pos_backend.field.isCash', type: 'boolean' },
  ],
  groupable: [{ key: 'journalName', label: 'pos_backend.field.journal' }],
  sortable: [{ key: 'name', label: 'pos_backend.field.name' }],
  defaultSort: [{ key: 'name', dir: 'asc' }],
})
