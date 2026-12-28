import type { JSXChild } from '@faifoapp/ketjs-view'
import { dueText } from '../../shared/due.tsx'
import type { Kit } from '../../shared/kit.tsx'
import type { PlannedActivity } from '../buckets.ts'

/** The activities to work through; a row opens the dialog that finishes it. */
export const activityQueue = (
  k: Kit,
  rows: PlannedActivity[],
  { filtered, due }: { filtered: boolean; due: boolean },
): JSXChild => {
  const { t, words, model } = k
  return k.table({
    label: t('Hàng đợi công việc', 'Activity queue'),
    rows,
    rowHref: (row) =>
      row.record.writable && model.can.write
        ? k.here({ dialog: 'activity-complete', id: row.record.id, activity: row.id })
        : k.recordHref(row.record.id),
    columns: [
      {
        key: 'title',
        label: t('Việc', 'Activity'),
        priority: 'primary',
        wrap: true,
        cell: (row) => k.lines(row.title, words.activityType[row.type] ?? row.type),
      },
      { key: 'due', label: t('Hạn', 'Due'), cell: (row) => dueText(k, row.dueAt) },
      {
        key: 'record',
        label: t('Hồ sơ', 'Record'),
        wrap: true,
        cell: (row) => k.lines(row.record.name, `${row.record.id} · ${row.record.partner}`),
      },
      {
        key: 'value',
        label: t('Giá trị', 'Value'),
        align: 'end',
        priority: 'secondary',
        cell: (row) =>
          row.record.kind === 'opportunity' ? k.amount(row.record.revenue, true) : k.muted(words.kind.lead),
      },
      {
        key: 'owner',
        label: t('Phụ trách', 'Owner'),
        priority: 'secondary',
        cell: (row) => k.owner(row.owner),
      },
    ],
    emptyTitle: filtered
      ? t('Không có việc khớp bộ lọc', 'No activities match the filters')
      : due
        ? t('Không còn việc đến hạn', 'Nothing due')
        : t('Không có việc trong nhóm này', 'No activities here'),
    emptyMessage: filtered
      ? t('Đổi hoặc bỏ bớt bộ lọc.', 'Change or remove a filter.')
      : due
        ? t('Mọi việc quá hạn và hôm nay đã xong.', 'Everything overdue or due today is done.')
        : t('Chọn nhóm khác để xem việc còn mở.', 'Pick another group to see open activities.'),
  })
}
