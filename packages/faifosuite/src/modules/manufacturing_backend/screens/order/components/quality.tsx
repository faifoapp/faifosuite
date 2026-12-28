import type { Translator } from '@faifoapp/ketjs'
import { Surface } from 'faifo-design'
import type { FaifoGridIslandConfig } from 'faifo-design'
import { ketGridLocale } from '../../../../../ui/ket-grid-locale.ts'
import { badge } from '../../../../../ui/primitives.tsx'
import { notice as Notice } from '../../../../../ui/state.tsx'
import { section as Section, stack } from '../../../../../ui/surfaces.tsx'
import { dataTable } from '../../../../../ui/table.tsx'
import { qualityFormId } from '../form.ts'
import type { ManufacturingQuality } from '../types.ts'
import type { OrderForms } from './forms.tsx'

/** A pending template check's criteria, one row each: a reading for a range, a verdict for a pass/fail. */
const criteriaGrid = (
  _: Translator,
  check: ManufacturingQuality['checks'][number],
  form: string,
): FaifoGridIslandConfig => ({
  label: _('manufacturing_backend.quality.criteriaOf', { lot: check.lotName }),
  ...ketGridLocale(_.locale === 'en' ? 'en' : 'vi'),
  columns: [
    { key: 'name', label: _('manufacturing_backend.quality.criterion'), type: 'text' },
    { key: 'requirement', label: _('manufacturing_backend.quality.requirement'), type: 'text' },
    {
      key: 'value',
      label: _('manufacturing_backend.quality.value'),
      type: 'number',
      editable: true,
      lockedBy: 'verdictOnly',
      width: 120,
    },
    {
      key: 'verdict',
      label: _('manufacturing_backend.quality.verdict'),
      type: 'select',
      editable: true,
      lockedBy: 'readingOnly',
      options: ['pass', 'fail'].map((value) => ({
        value,
        label: _(`manufacturing_backend.quality.sensory.${value}`),
      })),
      width: 140,
    },
    { key: 'required', label: _('manufacturing_backend.quality.required'), type: 'text', width: 112 },
  ],
  rows: (check.template?.criteria ?? []).map((criterion) => ({
    id: criterion.id,
    name: criterion.name,
    requirement: criterion.requirement,
    value: null,
    verdict: null,
    required: criterion.required
      ? _('manufacturing_backend.quality.requiredYes')
      : _('manufacturing_backend.quality.requiredNo'),
    verdictOnly: !criterion.range,
    readingOnly: criterion.range,
  })),
  name: 'results',
  form,
  visibleRows: 8,
})

const qualityTone = (state: string) =>
  state === 'passed' ? 'positive' : state === 'failed' ? 'danger' : 'warning'

/** Lots waiting for their check head the section; each pending lot has its own form for the foreman. */
export const qualitySection = (
  _: Translator,
  quality: ManufacturingQuality,
  action: string,
  { OrderForm, OrderGrid }: OrderForms,
) => {
  const pending = quality.checks.filter((check) => check.state === 'pending')
  return (
    <Surface
      title={_('manufacturing_backend.quality.title')}
      body={stack([
        pending.length ? (
          <Notice
            tone="warning"
            title={_('manufacturing_backend.quality.pending')}
            message={_('manufacturing_backend.quality.pendingLots', {
              lots: pending.map((check) => check.lotName).join(', '),
            })}
          />
        ) : null,
        dataTable(_, {
          rows: quality.checks,
          id: (check) => check.id,
          columns: [
            {
              key: 'lot',
              label: _('manufacturing_backend.quality.lot'),
              cell: (check) => check.lotName,
              priority: 'primary',
            },
            {
              key: 'state',
              label: _('manufacturing_backend.field.state'),
              cell: (check) =>
                badge(
                  _(`manufacturing_backend.quality.state.${check.state}`),
                  qualityTone(check.state),
                  check.state,
                ),
            },
            ...(quality.checks.some((check) => !check.template)
              ? [
                  {
                    key: 'ph',
                    label: _('manufacturing_backend.quality.ph'),
                    cell: (check: ManufacturingQuality['checks'][number]) =>
                      check.template ? '—' : `${check.ph ?? '—'} (${check.range})`,
                  },
                  {
                    key: 'sensory',
                    label: _('manufacturing_backend.quality.sensory'),
                    cell: (check: ManufacturingQuality['checks'][number]) =>
                      check.sensory ? _(`manufacturing_backend.quality.sensory.${check.sensory}`) : '—',
                  },
                ]
              : []),
            ...(quality.checks.some((check) => check.template)
              ? [
                  {
                    key: 'results',
                    label: _('manufacturing_backend.quality.results'),
                    cell: (check: ManufacturingQuality['checks'][number]) =>
                      check.template?.results.length
                        ? check.template.results
                            .map(
                              (result) =>
                                `${result.name}: ${result.value}${result.passed === false ? ` (${_('manufacturing_backend.quality.sensory.fail').toLowerCase()})` : ''}`,
                            )
                            .join(' · ')
                        : '—',
                  },
                ]
              : []),
            {
              key: 'note',
              label: _('manufacturing_backend.quality.note'),
              cell: (check) => check.note ?? '—',
            },
          ],
        }),
        ...(quality.check
          ? pending.map((check) => {
              const form = qualityFormId(check.id)
              return check.template ? (
                <Section
                  title={_('manufacturing_backend.quality.criteriaOf', { lot: check.lotName })}
                  body={stack([
                    <OrderGrid id={`${form}-criteria`} config={criteriaGrid(_, check, form)} />,
                    <OrderForm
                      columns={3}
                      id={form}
                      action={action}
                      hidden={{ action: 'quality', checkId: check.id }}
                      fields={[
                        {
                          name: 'note',
                          label: _('manufacturing_backend.quality.note'),
                          type: 'textarea',
                          span: 'full',
                        },
                      ]}
                      submit={_('manufacturing_backend.quality.check')}
                      submitVariant="primary"
                    />,
                  ])}
                />
              ) : (
                <OrderForm
                  columns={3}
                  id={form}
                  action={action}
                  hidden={{ action: 'quality', checkId: check.id }}
                  fields={[
                    {
                      name: 'ph',
                      label: _('manufacturing_backend.quality.phOf', { lot: check.lotName }),
                      type: 'decimal',
                      required: true,
                      help: _('manufacturing_backend.quality.range', { range: check.range }),
                      span: 'half',
                    },
                    {
                      name: 'sensory',
                      label: _('manufacturing_backend.quality.sensory'),
                      type: 'select',
                      required: true,
                      options: ['pass', 'fail'].map((value) => ({
                        value,
                        label: _(`manufacturing_backend.quality.sensory.${value}`),
                      })),
                      span: 'half',
                    },
                    {
                      name: 'note',
                      label: _('manufacturing_backend.quality.note'),
                      type: 'textarea',
                      span: 'full',
                    },
                  ]}
                  submit={_('manufacturing_backend.quality.check')}
                  submitVariant="primary"
                />
              )
            })
          : []),
      ])}
    />
  )
}
