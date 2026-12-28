import { defineRowList } from '../../../backend/row-list.ts'

export const posConfigurationListSearch = defineRowList({
  key: 'pos.configurations',
  searchable: [{ key: 'name' }, { key: 'warehouseName' }],
  filterable: [
    { key: 'name', label: 'pos_backend.field.name', type: 'text' },
    { key: 'warehouseName', label: 'pos_backend.field.warehouse', type: 'text' },
    { key: 'maximumDifference', label: 'pos_backend.field.maximumDifference', type: 'number' },
  ],
  groupable: [{ key: 'warehouseName', label: 'pos_backend.field.warehouse' }],
  sortable: [
    { key: 'name', label: 'pos_backend.field.name' },
    { key: 'maximumDifference', label: 'pos_backend.field.maximumDifference' },
  ],
  defaultSort: [{ key: 'name', dir: 'asc' }],
})
