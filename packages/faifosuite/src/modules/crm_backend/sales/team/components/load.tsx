// How a team stands: its open work, its members' load and the rules that send it records.
import { Grid, Metric, Progress } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import { edit } from '../../configuration/components/cells.tsx'
import type { AssignmentRule, SalesModel } from '../../shared/types.ts'

type Team = NonNullable<SalesModel['team']>

export const teamMetrics = (k: Kit, team: Team): JSXChild => {
  const { t, fmt } = k,
    month = k.model.clock.slice(0, 7)
  return Grid({
    columns: 4,
    mobileColumns: 2,
    items: [
      Metric({
        label: t('Hồ sơ mở', 'Open records'),
        value: fmt.number(team.open),
        href: k.href('cases', { view: 'open', team: team.id }),
      }),
      Metric({
        label: t('Chưa phân công', 'Unassigned'),
        value: fmt.number(team.unassigned),
        ...(team.unassigned ? { tone: 'warning' as const } : {}),
        href: k.href('cases', { view: 'open', team: team.id, owner: 'none' }),
      }),
      Metric({
        label: t('Pipeline', 'Pipeline'),
        value: fmt.short(team.gross),
        detail: t('Tổng cơ hội mở', 'Open deals total'),
      }),
      Metric({
        label: t('Thắng tháng này', 'Won this month'),
        value: fmt.short(team.won),
        href: k.href('cases', { view: 'won', team: team.id, closed: month }),
      }),
    ],
  })
}

export const memberTable = (k: Kit, team: Team): JSXChild => {
  const { t, fmt } = k,
    admin = k.model.can.admin,
    busiest = Math.max(1, ...team.members.map((member) => member.open))
  return k.table({
    title: t('Thành viên', 'Members'),
    description: t(
      'Tải việc tính trên hồ sơ mở của từng người trong phạm vi xem.',
      "Load counts each person's open records within your scope.",
    ),
    rows: team.members,
    rowHref: admin
      ? (m) => k.here({ dialog: 'member', memberId: m.id })
      : (m) => k.href('cases', { view: 'open', owner: m.userId }),
    columns: [
      {
        key: 'name',
        label: t('Thành viên', 'Member'),
        priority: 'primary',
        cell: (m) =>
          k.lines(
            k.owner(m.userId),
            m.active ? null : t('Tạm dừng nhận hồ sơ', 'Not receiving records'),
            'warning',
          ),
      },
      {
        key: 'capacity',
        label: t('Trọng số nhận việc', 'Assignment weight'),
        align: 'end',
        kind: 'number',
        priority: 'secondary',
        cell: (m) => String(m.capacity),
      },
      {
        key: 'load',
        label: t('Tải việc', 'Load'),
        cell: (m) =>
          Progress({
            value: Math.round((m.open / busiest) * 100),
            label: t(`${m.open} hồ sơ mở · ${m.inTeam} của đội`, `${m.open} open · ${m.inTeam} in team`),
            tone: m.overdue ? 'warning' : 'primary',
          }),
      },
      {
        key: 'weighted',
        label: t('Trọng số pipeline', 'Weighted'),
        align: 'end',
        kind: 'currency',
        priority: 'secondary',
        cell: (m) => fmt.short(m.weighted),
      },
      {
        key: 'planned',
        label: t('Việc', 'Activities'),
        align: 'end',
        cell: (m) =>
          k.lines(
            fmt.number(m.planned),
            m.overdue ? t(`${m.overdue} quá hạn`, `${m.overdue} overdue`) : null,
            'danger',
          ),
      },
      {
        key: 'won',
        label: t('Thắng tháng này', 'Won this month'),
        align: 'end',
        kind: 'currency',
        cell: (m) => fmt.short(m.won),
      },
    ],
    emptyTitle: t('Đội chưa có thành viên', 'No members yet'),
    emptyMessage: t('Thêm thành viên để đội nhận hồ sơ.', 'Add members so the team receives records.'),
  })
}

export const teamRules = (k: Kit, rules: AssignmentRule[]): JSXChild => {
  const { t } = k
  return k.table({
    title: t('Quy tắc phân công của đội', "The team's assignment rules"),
    rows: rules,
    ...edit(k, 'assignmentRules'),
    columns: [
      { key: 'name', label: t('Quy tắc', 'Rule'), priority: 'primary', cell: (rule) => rule.name },
      {
        key: 'priority',
        label: t('Ưu tiên', 'Priority'),
        align: 'end',
        kind: 'number',
        cell: (rule) => String(rule.priority),
      },
      {
        key: 'active',
        label: t('Trạng thái', 'Status'),
        cell: (rule) =>
          rule.active ? k.badge(t('Đang dùng', 'Active'), 'positive') : k.badge(t('Tắt', 'Off')),
      },
    ],
    emptyTitle: t('Chưa có quy tắc riêng', 'No rules of its own'),
    emptyMessage: t(
      'Hồ sơ của đội được giao theo cách phân công của đội.',
      "Records are assigned by the team's mode.",
    ),
  })
}
