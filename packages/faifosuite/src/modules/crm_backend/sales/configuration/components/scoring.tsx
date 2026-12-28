// What makes a lead worth a call first.
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import type { SettingsGroups, SimulatedCase } from '../../shared/types.ts'
import { active, add, edit } from './cells.tsx'

export const scoringTab = (k: Kit, groups: SettingsGroups, simulation: SimulatedCase[]): JSXChild[] => {
  const { t } = k
  const fields: Record<string, string> = {
    email: 'Email',
    utmSource: t('Nguồn', 'Source'),
    expectedRevenue: t('Doanh thu dự kiến', 'Expected revenue'),
  }
  const operators: Record<string, string> = {
    present: t('có giá trị', 'is present'),
    eq: '=',
    contains: t('chứa', 'contains'),
    gte: '≥',
  }
  return [
    k.table({
      title: t('Quy tắc chấm điểm', 'Scoring rules'),
      description: t(
        'Điểm lead là tổng điểm các quy tắc khớp.',
        "A lead's score adds up the matching rules.",
      ),
      actions: add(k, 'scoreRules', t('Thêm quy tắc', 'Add rule')),
      rows: groups.scoreRules,
      emptyTitle: t('Chưa có quy tắc chấm điểm', 'No scoring rules yet'),
      ...edit(k, 'scoreRules'),
      columns: [
        { key: 'name', label: t('Quy tắc', 'Rule'), priority: 'primary', cell: (row) => row.name },
        {
          key: 'condition',
          label: t('Điều kiện', 'Condition'),
          wrap: true,
          cell: (row) =>
            `${fields[row.field] ?? row.field} ${operators[row.operator] ?? row.operator}${row.operator === 'present' ? '' : ` ${row.value}`}`,
        },
        {
          key: 'points',
          label: t('Điểm', 'Points'),
          align: 'end',
          kind: 'number',
          cell: (row) => `+${row.points}`,
        },
        { key: 'active', label: t('Trạng thái', 'Status'), cell: (row) => active(k, row) },
      ],
    }),
    k.table({
      title: t('Điểm của hồ sơ đang mở', 'Scores of open records'),
      description: t('Quy tắc nào đã cộng điểm cho từng hồ sơ.', 'Which rules added points to each record.'),
      rows: simulation,
      rowHref: (row) => k.recordHref(row.id),
      columns: [
        {
          key: 'name',
          label: t('Hồ sơ', 'Record'),
          priority: 'primary',
          wrap: true,
          cell: (row) => k.lines(row.name, row.id),
        },
        {
          key: 'score',
          label: t('Điểm', 'Score'),
          align: 'end',
          kind: 'number',
          cell: (row) => String(row.score),
        },
        {
          key: 'matched',
          label: t('Quy tắc khớp', 'Matching rules'),
          wrap: true,
          cell: (row) =>
            row.points
              .filter((p) => p.matched)
              .map((p) => `${p.name} +${p.points}`)
              .join(' · ') || t('Không khớp quy tắc nào', 'No rule matched'),
        },
      ],
    }),
  ]
}
