import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import { WORK_CENTERS_PATH } from '../paths.ts'
import { tones } from '../components/tones.ts'

export const workCenterListProps = (_: Translator, initial: RowListAnswer, scope: string): RowListProps => ({
  href: initial.href,
  initial,
  read: `${WORK_CENTERS_PATH}/read${scope}`,
  marker: 'manufacturing-work-center-list',
  lang: _.locale,
  columns: [
    {
      key: 'code',
      label: _('manufacturing_backend.field.code'),
      kind: 'identifier',
      priority: 'primary',
      format: { kind: 'text', field: 'code' },
    },
    {
      key: 'name',
      label: _('manufacturing_backend.field.name'),
      priority: 'secondary',
      width: 'wide',
      sortKey: 'name',
      format: { kind: 'text', field: 'name' },
    },
    {
      key: 'skill',
      label: _('manufacturing_backend.field.skill'),
      format: { kind: 'text', field: 'skillLabel' },
    },
    {
      key: 'capacity',
      label: _('manufacturing_backend.field.capacity'),
      align: 'end',
      sortKey: 'capacity',
      format: { kind: 'text', field: 'capacity' },
    },
    {
      key: 'timeEfficiency',
      label: _('manufacturing_backend.field.efficiency'),
      align: 'end',
      format: { kind: 'text', field: 'timeEfficiency' },
    },
    {
      key: 'costPerHour',
      label: _('manufacturing_backend.field.cost'),
      align: 'end',
      sortKey: 'costPerHour',
      format: { kind: 'text', field: 'costPerHour' },
    },
    {
      key: 'active',
      label: _('manufacturing_backend.field.state'),
      kind: 'status',
      format: {
        kind: 'status',
        field: 'state',
        tones: tones(_, 'state', { active: 'positive', archived: 'neutral' }),
      },
    },
  ],
  labels: rowListLabels(_, {
    empty: _('manufacturing_backend.empty.workCenters'),
    emptyHint: _('manufacturing_backend.empty.workCentersHint'),
    announce: _.locale === 'en' ? '{from}–{to} of {total} work centers' : '{from}–{to} / {total} trạm',
    announceNone: _('manufacturing_backend.empty.workCenters'),
  }),
  controls: { kind: 'bar', config: initial.search! },
  open: { kind: 'page', path: `${WORK_CENTERS_PATH}/{id}${scope}` },
  pin: [...SCOPE_KEYS],
})
