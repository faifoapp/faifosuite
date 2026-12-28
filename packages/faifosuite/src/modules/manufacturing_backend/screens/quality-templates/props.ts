import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import { QUALITY_TEMPLATES_PATH } from '../paths.ts'
import { tones } from '../components/tones.ts'

export const qualityTemplateListProps = (
  _: Translator,
  initial: RowListAnswer,
  scope: string,
): RowListProps => ({
  href: initial.href,
  initial,
  read: `${QUALITY_TEMPLATES_PATH}/read${scope}`,
  marker: 'manufacturing-quality-template-list',
  lang: _.locale,
  columns: [
    {
      key: 'name',
      label: _('manufacturing_backend.field.name'),
      priority: 'primary',
      width: 'wide',
      sortKey: 'name',
      format: { kind: 'text', field: 'name' },
    },
    {
      key: 'product',
      label: _('manufacturing_backend.field.product'),
      format: { kind: 'text', field: 'product' },
    },
    {
      key: 'criteria',
      label: _('manufacturing_backend.qualityTemplates.criteria'),
      kind: 'number',
      format: { kind: 'text', field: 'criteria' },
    },
    {
      key: 'state',
      label: _('manufacturing_backend.field.state'),
      format: {
        kind: 'status',
        field: 'state',
        tones: tones(_, 'qualityTemplates', { active: 'positive', archived: 'neutral' }),
      },
    },
  ],
  labels: rowListLabels(_, {
    empty: _('manufacturing_backend.qualityTemplates.empty'),
    emptyHint: _('manufacturing_backend.qualityTemplates.emptyHint'),
    announce: _.locale === 'en' ? '{from}–{to} of {total} templates' : '{from}–{to} / {total} mẫu',
    announceNone: _('manufacturing_backend.qualityTemplates.empty'),
  }),
  controls: {
    kind: 'search',
    label: _('manufacturing_backend.qualityTemplates.title'),
    placeholder: _('manufacturing_backend.qualityTemplates.title'),
    submitLabel: _.locale === 'en' ? 'Search' : 'Tìm kiếm',
  },
  open: { kind: 'page', path: `${QUALITY_TEMPLATES_PATH}/{id}${scope}` },
  pin: [...SCOPE_KEYS],
})
