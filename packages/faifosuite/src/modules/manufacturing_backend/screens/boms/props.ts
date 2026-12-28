import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import { BOMS_PATH } from '../paths.ts'
import { tones } from '../components/tones.ts'

export const bomListProps = (_: Translator, initial: RowListAnswer, scope: string): RowListProps => ({
  href: initial.href,
  initial,
  read: `${BOMS_PATH}/read${scope}`,
  marker: 'manufacturing-bom-list',
  lang: _.locale,
  columns: [
    {
      key: 'code',
      label: _('manufacturing_backend.field.code'),
      kind: 'identifier',
      priority: 'primary',
      sortKey: 'code',
      format: { kind: 'text', field: 'code' },
    },
    {
      key: 'product',
      label: _('manufacturing_backend.field.product'),
      priority: 'secondary',
      width: 'wide',
      sortKey: 'product',
      format: { kind: 'text', field: 'product' },
    },
    {
      key: 'quantity',
      label: _('manufacturing_backend.field.quantity'),
      align: 'end',
      format: { kind: 'text', field: 'quantity' },
    },
    {
      key: 'version',
      label: _('manufacturing_backend.field.version'),
      align: 'end',
      format: { kind: 'text', field: 'versionLabel' },
    },
    {
      key: 'state',
      label: _('manufacturing_backend.field.state'),
      kind: 'status',
      format: {
        kind: 'status',
        field: 'state',
        tones: tones(_, 'bomState', {
          draft: 'neutral',
          review: 'warning',
          active: 'positive',
          archived: 'neutral',
        }),
      },
    },
  ],
  labels: rowListLabels(_, {
    empty: _('manufacturing_backend.empty.boms'),
    emptyHint: _('manufacturing_backend.empty.bomsHint'),
    announce:
      _.locale === 'en' ? '{from}–{to} of {total} bills of materials' : '{from}–{to} / {total} định mức',
    announceNone: _('manufacturing_backend.empty.boms'),
  }),
  controls: { kind: 'bar', config: initial.search! },
  open: { kind: 'page', path: `${BOMS_PATH}/{id}${scope}` },
  pin: [...SCOPE_KEYS, 'preset'],
})
