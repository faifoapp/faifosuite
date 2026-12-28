// What is planned, what is noted and what has happened, with what other modules keep about the record.
import { RelatedIsland } from '../../../../../ui/client/crm-sales-markup.tsx'
import { ActionGroup, ActivityTimeline, LinkButton, Stack, Surface } from 'faifo-design'
import { iconPlus } from 'faifo-design/icons'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { dueText } from '../../shared/due.tsx'
import type { Kit } from '../../shared/kit.tsx'
import type { Activity, CaseDetail } from '../../shared/types.ts'
import { noteForm } from '../form.ts'
import { historyItems } from '../history.tsx'

export const openActivities = (detail: CaseDetail): Activity[] =>
  detail.activities.filter((one) => one.state === 'open').sort((a, b) => a.dueAt.localeCompare(b.dueAt))

const planned = (k: Kit, detail: CaseDetail): JSXChild => {
  const { t, words } = k,
    { editable, record } = detail,
    open = record.terminal === 'open'
  const schedule = (variant: 'secondary' | 'tertiary') =>
    LinkButton({
      label: t('Lên lịch', 'Schedule'),
      href: k.here({ dialog: 'activity' }),
      variant,
      icon: iconPlus,
    })
  return k.table({
    title: t('Việc cần làm', 'To do'),
    ...(editable
      ? {
          actions: ActionGroup({
            actions: [
              schedule('tertiary'),
              LinkButton({
                label: t('Áp dụng kế hoạch', 'Apply plan'),
                href: k.here({ dialog: 'plan' }),
                variant: 'tertiary',
              }),
            ],
          }),
        }
      : {}),
    label: t('Việc cần làm của hồ sơ', "The record's open activities"),
    rows: openActivities(detail),
    ...(editable
      ? { rowHref: (row: Activity) => k.here({ dialog: 'activity-complete', activity: row.id }) }
      : {}),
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
        key: 'owner',
        label: t('Phụ trách', 'Owner'),
        priority: 'secondary',
        cell: (row) => k.owner(row.owner),
      },
    ],
    emptyTitle: open
      ? t('Chưa có bước tiếp theo', 'No next step')
      : t('Không còn việc mở', 'No open activities'),
    emptyMessage: open
      ? t(
          'Lên lịch một việc có hạn để hồ sơ không bị bỏ quên.',
          'Schedule a dated activity so the record is not forgotten.',
        )
      : t('Hồ sơ đã đóng.', 'The record is closed.'),
  })
}

/**
 * What other modules keep about the record (`crm_backend:record.related`): one island each, which reads and
 * draws its own part. The host lays out nothing, so an island with nothing about this record takes no room.
 */
const relatedHosts = (k: Kit, caseId: string): JSXChild[] =>
  (k.model.related ?? []).map((island) => <RelatedIsland island={island} data={{ caseId, lang: k.lang }} />)

export const activityTab = (k: Kit, detail: CaseDetail, live: boolean): JSXChild => {
  const { t } = k
  return Stack({
    items: k.present<JSXChild>([
      planned(k, detail),
      detail.writable
        ? Surface({
            title: t('Ghi chú nội bộ', 'Internal note'),
            body: k.form({
              form: noteForm,
              label: t('Thêm ghi chú', 'Add note'),
              row: detail.record,
              variant: 'secondary',
              fields: [
                k.field('message', t('Ghi chú', 'Note'), '', {
                  type: 'textarea',
                  required: true,
                  span: 'full',
                }),
              ],
            }),
          })
        : null,
      ...(live ? relatedHosts(k, detail.record.id) : []),
      Surface({
        title: t('Lịch sử hoạt động', 'Activity history'),
        body: ActivityTimeline({
          label: t('Lịch sử hoạt động của hồ sơ', "The record's activity history"),
          items: historyItems(k, detail),
          emptyTitle: t('Chưa có hoạt động', 'No activity yet'),
          emptyMessage: t(
            'Tương tác, email và thay đổi sẽ xuất hiện ở đây.',
            'Interactions, emails and changes appear here.',
          ),
        }),
      }),
    ]),
  })
}
