// The columns of buildings, floors and rooms, wherever a hotel page lists them.
import type { Translator } from '@faifoapp/ketjs'
import { badge, code, type Column } from '../../../ui/page-kit.ts'
import { roomStatusTone as statusTone } from '../room-status.ts'
import type { BuildingRow, FloorRow } from './shared/location.tsx'
import type { RoomRow } from './shared/room.tsx'

export const roomColumns = (_: Translator): Array<Column<RoomRow>> => [
  { key: 'code', label: _('hospitality_core.col.code'), cell: (row) => code(row.code), kind: 'identifier' },
  { key: 'name', label: _('hospitality_core.col.name'), cell: (row) => row.name, priority: 'primary' },
  {
    key: 'roomType',
    label: _('hospitality_core.col.roomType'),
    cell: (row) => row.roomType?.name ?? code(row.roomTypeId),
  },
  {
    key: 'location',
    label: _('hospitality_core.col.location'),
    cell: (row) =>
      [row.building?.name ?? row.building?.code, row.floor?.name ?? row.floor?.code]
        .filter(Boolean)
        .join(' · ') || '—',
  },
  {
    key: 'capacity',
    label: _('hospitality_core.col.capacity'),
    cell: (row) => String(row.capacity),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'status',
    label: _('hospitality_core.col.status'),
    cell: (row) => badge(_(`hospitality_core.roomStatus.${row.status}`), statusTone(row.status), row.status),
    kind: 'status',
    priority: 'primary',
  },
]

export const buildingColumns = (_: Translator): Array<Column<BuildingRow>> => [
  { key: 'code', label: _('hospitality_core.col.code'), cell: (row) => code(row.code), kind: 'identifier' },
  { key: 'name', label: _('hospitality_core.col.name'), cell: (row) => row.name, priority: 'primary' },
  {
    key: 'floors',
    label: _('hospitality_core.room.metric.floors'),
    cell: (row) => String(row.floors?.filter((floor) => floor.active !== false).length ?? 0),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'rooms',
    label: _('hospitality_core.col.rooms'),
    cell: (row) => String(row.rooms?.filter((room) => room.active !== false).length ?? 0),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'active',
    label: _('hospitality_core.col.status'),
    cell: (row) =>
      badge(
        _(row.active ? 'hospitality_core.value.active' : 'hospitality_core.value.inactive'),
        row.active ? 'positive' : 'neutral',
      ),
    kind: 'status',
  },
]

export const floorColumns = (_: Translator): Array<Column<FloorRow>> => [
  { key: 'code', label: _('hospitality_core.col.code'), cell: (row) => code(row.code), kind: 'identifier' },
  { key: 'name', label: _('hospitality_core.col.name'), cell: (row) => row.name, priority: 'primary' },
  {
    key: 'building',
    label: _('hospitality_core.room.field.building'),
    cell: (row) => row.building?.name ?? row.building?.code ?? code(row.buildingId),
  },
  {
    key: 'sequence',
    label: _('hospitality_core.room.field.sequence'),
    cell: (row) => String(row.sequence),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'rooms',
    label: _('hospitality_core.col.rooms'),
    cell: (row) => String(row.rooms?.filter((room) => room.active !== false).length ?? 0),
    align: 'end',
    kind: 'number',
  },
  {
    key: 'active',
    label: _('hospitality_core.col.status'),
    cell: (row) =>
      badge(
        _(row.active ? 'hospitality_core.value.active' : 'hospitality_core.value.inactive'),
        row.active ? 'positive' : 'neutral',
      ),
    kind: 'status',
  },
]
