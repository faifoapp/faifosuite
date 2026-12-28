// What was said to the customer and what is planned next.
import { ActionGroup, LinkButton, Stack } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../shared/kit.tsx'
import { missingSheet } from '../shared/sheet.tsx'
import type { CaseDetail } from '../shared/types.ts'
import {
  activityForm,
  cancelActivityForm,
  completeActivityForm,
  interactionForm,
  planForm,
  rescheduleForm,
} from './form.ts'
import type { Subject } from './subject.ts'

export const interactionDialog = ({ k, open }: Subject): JSXChild => {
  const { t, words } = k
  return open({
    title: t('Ghi tương tác', 'Log interaction'),
    size: 'small',
    form: { form: interactionForm },
    fields: [
      k.choose(
        'channel',
        t('Kênh', 'Channel'),
        'phone',
        (['phone', 'email', 'chat'] as const).map((id) => ({ id, name: words.channel[id] })),
      ),
      k.field('nextAt', t('Hẹn liên hệ lại', 'Next contact'), '', {
        type: 'datetime-local',
        help: t('Để trống nếu chưa hẹn.', 'Leave empty when nothing is planned.'),
      }),
      k.field('summary', t('Nội dung trao đổi', 'What was discussed'), '', {
        type: 'textarea',
        required: true,
        span: 'full',
      }),
    ],
  })
}

const ownerField = (k: Kit, detail: CaseDetail) =>
  k.choose(
    'assigneeUserId',
    k.t('Người phụ trách', 'Owner'),
    detail.record.assignee || k.model.actor.id,
    k.model.people,
  )

export const activityDialog = ({ k, detail, open }: Subject): JSXChild => {
  const { t, words } = k
  return open({
    title: t('Lên lịch công việc', 'Schedule activity'),
    form: { form: activityForm },
    fields: [
      k.field('summary', t('Việc cần làm', 'Activity'), '', { required: true, span: 'full' }),
      k.choose(
        'activityType',
        t('Loại', 'Type'),
        'call',
        Object.entries(words.activityType as Record<string, string>).map(([id, name]) => ({ id, name })),
      ),
      k.field('due', t('Hạn', 'Due'), '', { type: 'datetime-local', required: true }),
      ownerField(k, detail),
    ],
  })
}

export const planDialog = ({ k, detail, open }: Subject): JSXChild => {
  const { t, model } = k
  return open({
    title: t('Áp dụng kế hoạch', 'Apply plan'),
    size: 'small',
    form: { form: planForm },
    fields: [
      k.choose(
        'planId',
        t('Kế hoạch', 'Plan'),
        model.plans[0]?.id ?? '',
        model.plans.map((plan) => ({
          id: plan.id,
          name: `${plan.name} · ${t(`${plan.tasks} việc`, `${plan.tasks} tasks`)}`,
        })),
      ),
      k.field('start', t('Bắt đầu', 'Start'), model.clock.slice(0, 10), { type: 'date' }),
      ownerField(k, detail),
    ],
  })
}

/** Finishing, moving or dropping one planned activity. */
export const plannedDialog = ({ k, detail, closeHref, open }: Subject): JSXChild => {
  const { t, fmt, words, query } = k
  const active = detail.activities.find(
    (activity) => activity.id === query.get('activity') && activity.state === 'open',
  )
  if (!active)
    return missingSheet(
      k,
      closeHref,
      t('Công việc không còn mở', 'The activity is no longer open'),
      t(
        'Công việc đã được hoàn tất, hủy hoặc không tồn tại.',
        'It was completed, cancelled or does not exist.',
      ),
    )
  const types = words.activityType as Record<string, string>
  const lead = k.muted(
    `${types[active.type] ?? active.type}: ${active.title} · ${fmt.due(active.dueAt).label} · ${k.owner(active.owner)}`,
  )
  const about = { about: active.id, hidden: { activityId: active.id } }
  if (query.get('dialog') === 'reschedule')
    return open({
      title: t('Dời lịch', 'Reschedule'),
      form: { form: rescheduleForm, ...about },
      size: 'small',
      lead,
      fields: [
        k.field('due', t('Hạn mới', 'New due date'), active.dueAt.slice(0, 16), {
          type: 'datetime-local',
          required: true,
        }),
      ],
    })
  if (query.get('dialog') === 'activity-cancel')
    return open({
      title: t('Hủy công việc', 'Cancel activity'),
      form: { form: cancelActivityForm, ...about },
      size: 'small',
      lead,
      fields: [
        k.field('reason', t('Lý do hủy', 'Reason'), '', { type: 'textarea', required: true, span: 'full' }),
      ],
    })
  // The planner's row opens this dialog: the other outcomes of the same activity are one step away.
  return open({
    title: t('Hoàn tất công việc', 'Complete activity'),
    form: { form: completeActivityForm, ...about },
    size: 'small',
    lead: Stack({
      gap: 'compact',
      items: [
        lead,
        ActionGroup({
          actions: k.present<JSXChild>([
            LinkButton({
              label: t('Dời lịch', 'Reschedule'),
              href: k.same({ dialog: 'reschedule' }),
              variant: 'secondary',
            }),
            LinkButton({
              label: t('Hủy công việc', 'Cancel activity'),
              href: k.same({ dialog: 'activity-cancel' }),
              variant: 'secondary',
            }),
            k.screen === 'lead-detail'
              ? null
              : LinkButton({
                  label: t('Mở hồ sơ', 'Open record'),
                  href: k.recordHref(detail.record.id),
                  variant: 'secondary',
                }),
          ]),
        }),
      ],
    }),
    fields: [
      k.field('feedback', t('Kết quả', 'Outcome'), '', {
        type: 'textarea',
        span: 'full',
        help: t('Kết quả được ghi vào lịch sử hồ sơ.', "The outcome is added to the record's history."),
      }),
    ],
  })
}
