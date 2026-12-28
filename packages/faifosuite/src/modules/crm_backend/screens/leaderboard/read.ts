// The leaderboard's list: standings as `crm.gamification.list` ranks them.
import type { Row } from '@faifoapp/ketjs'
import type { FaifoTableColumn } from 'faifo-design'
import { PAGE_SIZE } from '../../../backend/paging.ts'
import { LEADERBOARD_PATH, linkFrom, timeText } from '../../import/model.ts'
import { rowsOf } from '../../list/read.ts'
import type { ListSpec } from '../../list/read.ts'

const count = (key: string, label: string): FaifoTableColumn => ({
  key,
  label,
  format: { kind: 'number', field: key },
  kind: 'number',
  align: 'end',
})

export const leaderboardList: ListSpec = {
  screen: 'leaderboard',
  path: LEADERBOARD_PATH,
  grant: 'crm.gamification.list',
  pageSize: PAGE_SIZE,
  params: { search: 'q', page: { name: 'page', by: 'page' }, filters: [], overlay: [], pin: [] },
  search: ['Tìm theo tên nhân viên', 'Search by name'],
  total: ['{total} người trong bảng', '{total} people ranked'],
  empty: ['Chưa có dữ liệu xếp hạng', 'No standings yet'],
  emptyHint: [
    'Tính lại để dựng bảng xếp hạng từ pipeline hiện tại.',
    'Recalculate to build the leaderboard from the current pipeline.',
  ],
  columns: (_) => [
    { ...count('rank', '#'), width: 'narrow' },
    {
      key: 'user',
      label: _('crm_backend.field.assignee'),
      format: { kind: 'text', field: 'userName' },
      priority: 'primary',
    },
    count('points', _('crm_backend.leaderboard.points')),
    count('won', _('crm.terminal.won')),
    count('lost', _('crm.terminal.lost')),
    count('assigned', _('crm_backend.leaderboard.assigned')),
    count('activities', _('crm_backend.leaderboard.activities')),
    {
      key: 'refreshed',
      label: _('crm_backend.timeline.at'),
      format: { kind: 'text', field: 'refreshed' },
      kind: 'date',
    },
  ],
  read: async ({ ctx, url, req, lang, search, offset, limit }) => {
    const [result, seesPeople] = await Promise.all([
      ctx.call('crm.gamification.list', { limit, cursor: offset, search }, url, req) as Promise<Row>,
      ctx.allows('user.listUsers', url, req),
    ])
    const rows = rowsOf(result.profiles, (profile) => ({
      id: String(profile.id),
      detailHref: seesPeople
        ? linkFrom(url.href, `/admin/users/${encodeURIComponent(String(profile.userId))}`)
        : '',
      rank: Number(profile.rank ?? 0),
      userName: String(profile.userName ?? profile.userId),
      points: Number(profile.points ?? 0),
      won: Number(profile.won ?? 0),
      lost: Number(profile.lost ?? 0),
      assigned: Number(profile.assigned ?? 0),
      activities: Number(profile.activitiesDone ?? 0),
      refreshed: timeText(lang, profile.refreshedAt),
    }))
    return { rows, total: Number(result.total ?? 0), offset }
  },
}
