import { DataMatrix, Text } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import type { SalesModel } from '../../shared/types.ts'

/** How many open activities each person has on each day of this week. */
export const weekLoad = (k: Kit, planner: NonNullable<SalesModel['planner']>): JSXChild => {
  const { t, fmt, model } = k,
    today = model.clock.slice(0, 10),
    owners = planner.owners.length ? planner.owners : [model.actor.id]
  const count = (owner: string, day: string) =>
    planner.open.filter((one) => one.owner === owner && one.dueAt.slice(0, 10) === day).length
  return DataMatrix({
    title: t('Lịch tuần này', 'This week'),
    description: t('Việc còn mở theo ngày đến hạn.', 'Open activities by due day.'),
    label: t('Số việc mở theo người và ngày', 'Open activities by owner and day'),
    rowLabel: t('Người phụ trách', 'Owner'),
    columns: planner.week.map((day) => ({ id: day, label: `${fmt.weekday(day)} ${fmt.date(day)}` })),
    rows: owners.map((owner) => ({
      id: owner,
      label: k.owner(owner),
      cells: Object.fromEntries(
        planner.week.map((day) => {
          const open = count(owner, day)
          return [
            day,
            open
              ? Text({
                  children: fmt.number(open),
                  variant: 'bodyMd',
                  numeric: true,
                  tone: day < today ? 'danger' : day === today ? 'warning' : 'default',
                })
              : k.muted('—'),
          ]
        }),
      ),
    })),
  } as Parameters<typeof DataMatrix>[0])
}
