// What a record is and where it stands: its status, its commands and its path through the stages.
import { ActionMenu, LinkButton, StagePath, Tabs } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { mergeTargets } from '../../dialogs/merge.tsx'
import type { Kit } from '../../shared/kit.tsx'
import type { CaseDetail } from '../../shared/types.ts'

export type CaseTab = 'activity' | 'detail' | 'quotes'
export const tabOf = (query: URLSearchParams): CaseTab => {
  const asked = query.get('tab')
  return asked === 'detail' || asked === 'quotes' ? asked : 'activity'
}

const command = (k: Kit, dialog: string, label: string, variant: 'primary' | 'secondary' = 'secondary') =>
  LinkButton({ label, href: k.here({ dialog }), variant })

export const caseActions = (k: Kit, detail: CaseDetail): JSXChild => {
  const { t } = k,
    { record, editable } = detail,
    admin = k.model.can.admin,
    lead = record.kind === 'lead'
  if (!editable)
    return k.group([
      detail.writable && admin && record.terminal !== 'open'
        ? command(k, 'reopen', t('Mở lại', 'Reopen'))
        : null,
    ])
  const item = (id: string, label: string, dialog = id) => ({ id, label, href: k.here({ dialog }) })
  return k.group([
    command(k, 'interaction', t('Ghi tương tác', 'Log interaction')),
    lead
      ? command(k, 'convert', t('Chuyển thành cơ hội', 'Convert to opportunity'), 'primary')
      : command(k, 'close', t('Chốt kết quả', 'Close outcome'), 'primary'),
    ActionMenu({
      id: 'crm-record-more',
      label: t('Thao tác khác', 'More actions'),
      triggerLabel: t('Thêm', 'More'),
      align: 'end',
      items: k.present([
        item('activity', t('Lên lịch công việc', 'Schedule activity')),
        item('plan', t('Áp dụng kế hoạch', 'Apply plan')),
        item('email', t('Soạn email', 'Compose email')),
        item('move', t('Chuyển giai đoạn', 'Move stage')),
        lead ? null : item('quote', t('Tạo báo giá', 'Create quote'), 'quote-create'),
        lead ? item('close', t('Chốt kết quả', 'Close outcome')) : null,
        admin ? item('assign', t('Phân công', 'Assign')) : null,
        admin && mergeTargets(detail).length ? item('merge', t('Gộp hồ sơ trùng', 'Merge duplicate')) : null,
      ]),
    }),
  ])
}

/**
 * Where this record stands. A closed one has passed every stage up to the one it closed from; its outcome is
 * the current step.
 */
export const casePath = (k: Kit, { record, path, editable }: CaseDetail): JSXChild => {
  const { t, words } = k,
    open = record.terminal === 'open'
  const reached = open
    ? path.find((stage) => stage.id === record.stageId)
    : (path.find((stage) => stage.id === record.closedFrom) ??
      (record.terminal === 'won' ? path.at(-1) : undefined))
  const stateOf = (stage: (typeof path)[number]) => {
    if (!reached) return 'upcoming' as const
    if (stage.sequence < reached.sequence || (!open && stage.id === reached.id)) return 'complete' as const
    return stage.id === reached.id ? ('current' as const) : ('upcoming' as const)
  }
  return StagePath({
    label: t('Tiến trình bán hàng', 'Sales path'),
    completeLabel: t('đã qua', 'completed'),
    steps: [
      ...path.map((stage) => ({
        id: stage.id,
        label: stage.name,
        state: stateOf(stage),
        href: editable && stage.id !== record.stageId ? k.here({ dialog: 'move', stage: stage.id }) : null,
      })),
      record.kind === 'lead' && open
        ? {
            id: 'convert',
            label: t('Thành cơ hội', 'Opportunity'),
            state: 'upcoming' as const,
            href: editable ? k.here({ dialog: 'convert' }) : null,
          }
        : {
            id: 'outcome',
            label: open ? t('Chốt', 'Close') : words.terminal[record.terminal]!,
            state: open ? ('upcoming' as const) : ('current' as const),
            tone: open ? null : record.terminal === 'won' ? ('positive' as const) : ('danger' as const),
            href: editable ? k.here({ dialog: 'close' }) : null,
          },
    ],
  })
}

export const caseTabs = (k: Kit, detail: CaseDetail, current: CaseTab): JSXChild => {
  const { t } = k
  const tab = (id: CaseTab, label: string, count?: number) => ({
    id,
    label,
    href: k.here({ tab: id === 'activity' ? null : id }),
    active: current === id,
    ...(count === undefined ? {} : { count }),
  })
  return Tabs({
    id: 'crm-record-tabs',
    label: t('Phần của hồ sơ', 'Record sections'),
    items: [
      tab(
        'activity',
        t('Hoạt động', 'Activity'),
        detail.activities.filter((one) => one.state === 'open').length,
      ),
      tab('detail', t('Thông tin', 'Details')),
      tab('quotes', t('Báo giá & đơn', 'Quotes & orders'), detail.quotes.length),
    ],
  })
}
