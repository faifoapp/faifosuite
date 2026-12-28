// Merging a duplicate: both records side by side, and the reader's word that the need is the same.
import { ConfirmDialog, Stack } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { missingSheet } from '../shared/sheet.tsx'
import type { CaseDetail } from '../shared/types.ts'
import { mergeForm } from './form.ts'
import type { Subject } from './subject.ts'

/** Records this one may be merged into: same customer and kind, both open. */
export const mergeTargets = ({ record, duplicates }: CaseDetail) =>
  duplicates.filter(
    (other) =>
      other.partnerId === record.partnerId && other.kind === record.kind && other.terminal === 'open',
  )

export const mergeDialog = ({ k, detail, closeHref }: Subject): JSXChild => {
  const { t } = k,
    record = detail.record,
    candidates = mergeTargets(detail),
    target = candidates.find((other) => other.id === k.query.get('target')) ?? candidates[0]
  if (!target)
    return missingSheet(
      k,
      closeHref,
      t('Không có hồ sơ đích hợp lệ', 'No eligible target'),
      t(
        'Chỉ gộp khi cùng khách, cùng loại và cả hai còn mở. Nhu cầu khác nhau cần giữ riêng.',
        'Merge only the same customer and kind while both are open. Keep different needs separate.',
      ),
    )
  const contact = (one: { contact: string; phone: string; email: string }) =>
    [one.contact, one.phone || one.email].filter(Boolean).join(' · ') || '—'
  const rows = [
    {
      id: 'need',
      field: t('Tiêu đề / nhu cầu', 'Title / need'),
      source: `${record.name} · ${record.description || '—'}`,
      target: `${target.name} · ${target.description || '—'}`,
    },
    {
      id: 'owner',
      field: t('Đội / phụ trách', 'Team / owner'),
      source: `${k.teamName(record.teamId) || '—'} · ${k.owner(record.assignee)}`,
      target: `${k.teamName(target.teamId) || '—'} · ${k.owner(target.assignee)}`,
    },
    {
      id: 'contact',
      field: t('Liên hệ (chọn bên dưới)', 'Contact (choose below)'),
      source: contact(record),
      target: contact(target),
    },
  ]
  return ConfirmDialog({
    id: 'sales-merge-confirm',
    mode: 'client',
    title: t('Gộp hồ sơ trùng', 'Merge duplicate records'),
    message: `${record.id} → ${target.id}. ${t(
      'Hồ sơ nguồn được lưu trữ; công việc, báo giá, đơn, trao đổi và lịch sử chuyển sang hồ sơ đích. Giai đoạn, doanh thu, xác suất và ngày chốt của đích được giữ.',
      "The source is archived; its activities, quotes, orders, messages and history move to the target. The target's stage, revenue, probability and close date remain.",
    )}`,
    closeHref,
    closeLabel: t('Giữ riêng', 'Keep separate'),
    confirmLabel: t('Gộp hồ sơ', 'Merge records'),
    confirmForm: 'sales-merge',
    details: Stack({
      items: [
        k.table({
          label: t('So sánh hai hồ sơ', 'Compare the two records'),
          rows,
          columns: [
            { key: 'field', label: t('Trường', 'Field'), priority: 'primary', cell: (row) => row.field },
            {
              key: 'source',
              label: t('Nguồn · lưu trữ', 'Source · archived'),
              wrap: true,
              cell: (row) => row.source,
            },
            {
              key: 'target',
              label: t('Đích · giữ lại', 'Target · kept'),
              wrap: true,
              cell: (row) => row.target,
            },
          ],
        }),
        k.form({
          form: mergeForm,
          label: t('Gộp hồ sơ', 'Merge records'),
          id: 'sales-merge',
          row: record,
          about: target.id,
          hidden: { targetId: target.id, targetVersion: target.version },
          bare: true,
          fields: [
            k.choose('keepContact', t('Giữ liên hệ của', 'Keep contact from'), 'target', [
              { id: 'target', name: t('Hồ sơ đích', 'Target') },
              { id: 'source', name: t('Hồ sơ nguồn', 'Source') },
            ]),
            k.check('sameNeed', t('Đã đối chiếu: cùng một nhu cầu', 'Reviewed: the same need'), false, {
              span: 'full',
            }),
          ],
        }),
      ],
    }),
  })
}
