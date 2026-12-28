// Who asks for what, and what the opportunity is worth.
import { DescriptionList, Stack, Surface } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { forecastForm } from '../../dialogs/form.ts'
import { forecastFields } from '../../dialogs/stage.tsx'
import type { Kit } from '../../shared/kit.tsx'
import type { CaseDetail } from '../../shared/types.ts'
import { saveCaseForm } from '../form.ts'

const priorities = (k: Kit) => [
  { id: '0', name: k.t('Bình thường', 'Normal') },
  { id: '1', name: k.t('Ưu tiên', 'Priority') },
  { id: '2', name: k.t('Cao', 'High') },
  { id: '3', name: k.t('Rất cao', 'Very high') },
]

const profile = (k: Kit, { record, editable }: CaseDetail): JSXChild => {
  const { t, model } = k,
    priority = String(Math.min(3, Math.max(0, record.priority ?? 0)))
  if (editable)
    return k.form({
      form: saveCaseForm,
      label: t('Lưu hồ sơ', 'Save record'),
      row: record,
      columns: 3,
      fields: [
        k.field('name', t('Tiêu đề', 'Title'), record.name, { required: true, span: 'full' }),
        k.field('contactName', t('Người liên hệ', 'Contact'), record.contact),
        k.field('phone', t('Điện thoại', 'Phone'), record.phone, { type: 'tel' }),
        k.field('email', 'Email', record.email, { type: 'email' }),
        k.choose('priority', t('Mức ưu tiên', 'Priority'), priority, priorities(k)),
        model.tags.length
          ? k.field('tagIds', t('Nhãn', 'Tags'), '', {
              type: 'checkbox-group',
              span: 'full',
              options: model.tags.map((tag) => ({
                value: tag.id,
                label: tag.name,
                checked: record.tags.includes(tag.id),
              })),
            })
          : null,
        k.field('description', t('Nhu cầu', 'Need'), record.description, { type: 'textarea', span: 'full' }),
      ],
    })
  const tags = record.tags.map((id) => model.tags.find((tag) => tag.id === id)?.name ?? id)
  return DescriptionList({
    label: t('Thông tin hồ sơ', 'Record details'),
    columns: 3,
    items: [
      { id: 'contact', label: t('Người liên hệ', 'Contact'), value: record.contact || '—' },
      { id: 'phone', label: t('Điện thoại', 'Phone'), value: k.phoneLink(record.phone) },
      { id: 'email', label: 'Email', value: record.email || '—' },
      {
        id: 'priority',
        label: t('Mức ưu tiên', 'Priority'),
        value: priorities(k).find((one) => one.id === priority)!.name,
      },
      { id: 'tags', label: t('Nhãn', 'Tags'), value: tags.join(', ') || '—' },
      { id: 'need', label: t('Nhu cầu', 'Need'), value: record.description || '—' },
    ],
  })
}

const forecast = (k: Kit, { record, editable }: CaseDetail): JSXChild => {
  const { t, fmt } = k
  if (editable)
    return k.form({
      form: forecastForm,
      label: t('Lưu dự báo', 'Save forecast'),
      row: record,
      columns: 3,
      variant: 'secondary',
      fields: forecastFields(k, record),
    })
  return DescriptionList({
    label: t('Dự báo', 'Forecast'),
    columns: 3,
    items: [
      {
        id: 'revenue',
        label: t('Doanh thu dự kiến', 'Expected revenue'),
        value: fmt.money(record.revenue),
      },
      { id: 'probability', label: t('Xác suất', 'Probability'), value: `${record.probability}%` },
      { id: 'weighted', label: t('Trọng số', 'Weighted'), value: fmt.money(record.weighted) },
      {
        id: 'closing',
        label: t('Dự kiến chốt', 'Expected close'),
        value: record.closing ? fmt.fullDate(record.closing) : '—',
      },
    ],
  })
}

export const detailTab = (k: Kit, detail: CaseDetail): JSXChild => {
  const { t } = k
  return Stack({
    items: k.present<JSXChild>([
      Surface({ title: t('Thông tin hồ sơ', 'Record details'), body: profile(k, detail) }),
      detail.record.kind === 'opportunity'
        ? Surface({
            title: t('Dự báo', 'Forecast'),
            description: t(
              'Giá trị và xác suất quyết định trọng số trên pipeline.',
              "Value and probability set the pipeline's weighted amount.",
            ),
            body: forecast(k, detail),
          })
        : null,
    ]),
  })
}
