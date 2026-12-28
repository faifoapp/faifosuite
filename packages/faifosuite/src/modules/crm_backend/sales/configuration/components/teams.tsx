// Who receives records: the teams, the rules that pick between them and what those rules would do now.
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import type { SettingsGroups, SimulatedCase } from '../../shared/types.ts'
import { active, add, edit } from './cells.tsx'

export const teamsTab = (k: Kit, groups: SettingsGroups, simulation: SimulatedCase[]): JSXChild[] => {
  const { t, fmt, words } = k
  return [
    k.table({
      title: t('Đội bán hàng', 'Sales teams'),
      description: t('Mở một đội để xem tải việc và thành viên.', 'Open a team to see its members and load.'),
      actions: add(k, 'teams', t('Thêm đội', 'Add team')),
      rows: groups.teams,
      rowHref: (row) => k.href('crm-team', { team: row.id }),
      columns: [
        { key: 'name', label: t('Đội', 'Team'), priority: 'primary', cell: (row) => row.name },
        { key: 'leader', label: t('Trưởng nhóm', 'Leader'), cell: (row) => k.owner(row.leaderUserId) },
        {
          key: 'mode',
          label: t('Cách phân công', 'Assignment'),
          priority: 'secondary',
          cell: (row) => words.assignmentMode[row.assignmentMode] ?? row.assignmentMode,
        },
        {
          key: 'members',
          label: t('Thành viên', 'Members'),
          align: 'end',
          kind: 'number',
          cell: (row) => fmt.number(row.members),
        },
        {
          key: 'open',
          label: t('Hồ sơ mở', 'Open'),
          align: 'end',
          kind: 'number',
          cell: (row) => fmt.number(row.open),
        },
        { key: 'active', label: t('Trạng thái', 'Status'), cell: (row) => active(k, row) },
      ],
    }),
    k.table({
      title: t('Quy tắc phân công', 'Assignment rules'),
      description: t(
        'Xét theo thứ tự ưu tiên; quy tắc đầu tiên khớp sẽ giao hồ sơ.',
        'Evaluated by priority; the first match assigns the record.',
      ),
      actions: add(k, 'assignmentRules', t('Thêm quy tắc', 'Add rule')),
      rows: [...groups.assignmentRules].sort((a, b) => a.priority - b.priority),
      emptyTitle: t('Chưa có quy tắc phân công', 'No assignment rules yet'),
      ...edit(k, 'assignmentRules'),
      columns: [
        {
          key: 'name',
          label: t('Quy tắc', 'Rule'),
          priority: 'primary',
          wrap: true,
          cell: (row) => row.name,
        },
        {
          key: 'priority',
          label: t('Ưu tiên', 'Priority'),
          align: 'end',
          kind: 'number',
          cell: (row) => String(row.priority),
        },
        {
          key: 'when',
          label: t('Điều kiện', 'Condition'),
          wrap: true,
          cell: (row) =>
            [
              row.utmSource ? `${t('Nguồn', 'Source')} = ${row.utmSource}` : null,
              row.minimumScore !== null && row.minimumScore !== undefined && row.minimumScore !== ''
                ? `${t('Điểm', 'Score')} ≥ ${row.minimumScore}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ') || t('Mọi hồ sơ', 'Every record'),
        },
        {
          key: 'team',
          label: t('Giao cho', 'Assign to'),
          cell: (row) =>
            k.lines(
              k.teamName(row.teamId) || '—',
              row.assigneeUserId ? k.owner(row.assigneeUserId) : t('Theo cách của đội', "By the team's mode"),
            ),
        },
        { key: 'active', label: t('Trạng thái', 'Status'), cell: (row) => active(k, row) },
      ],
    }),
    k.table({
      title: t('Mô phỏng phân công', 'Assignment simulation'),
      description: t(
        'Hồ sơ mở đầu tiên chạy qua quy tắc hiện tại; không ghi dữ liệu.',
        'The first open records run through the current rules; nothing is written.',
      ),
      rows: simulation,
      rowHref: (row) => k.recordHref(row.id),
      columns: [
        {
          key: 'name',
          label: t('Hồ sơ', 'Record'),
          priority: 'primary',
          wrap: true,
          cell: (row) => k.lines(row.name, `${row.id} · ${row.source}`),
        },
        {
          key: 'score',
          label: t('Điểm', 'Score'),
          align: 'end',
          kind: 'number',
          cell: (row) => String(row.score),
        },
        {
          key: 'current',
          label: t('Đang phụ trách', 'Current owner'),
          priority: 'secondary',
          cell: (row) => k.owner(row.assignee),
        },
        {
          key: 'preview',
          label: t('Quy tắc sẽ giao', 'Rule would assign'),
          wrap: true,
          cell: (row) => k.lines(k.owner(row.preview.owner), row.preview.rule),
        },
      ],
    }),
  ]
}
