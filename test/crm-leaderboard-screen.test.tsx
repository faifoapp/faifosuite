import assert from 'node:assert/strict'
import type { IncomingMessage } from 'node:http'
import { test } from 'node:test'
import type { Row, ServeContext, Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { listProps } from '../packages/faifosuite/src/modules/crm_backend/list/read.ts'
import { leaderboardScreen } from '../packages/faifosuite/src/modules/crm_backend/screens/leaderboard/page.tsx'
import { leaderboardList } from '../packages/faifosuite/src/modules/crm_backend/screens/leaderboard/read.ts'

const messages: Record<string, string> = {
  'crm_backend.leaderboard.title': 'Bảng xếp hạng',
  'crm_backend.leaderboard.refresh': 'Tính lại',
  'crm_backend.leaderboard.points': 'Điểm',
  'crm_backend.leaderboard.assigned': 'Đang phụ trách',
  'crm_backend.leaderboard.activities': 'Hoạt động đã xong',
  'crm_backend.leaderboard.emptyTitle': 'Chưa có dữ liệu xếp hạng',
  'crm_backend.leaderboard.emptyHint': 'Tính lại để dựng bảng xếp hạng từ pipeline.',
  'crm_backend.field.assignee': 'Nhân viên',
  'crm_backend.timeline.at': 'Cập nhật lúc',
  'crm.terminal.won': 'Thắng',
  'crm.terminal.lost': 'Thua',
  'backend.table.columns': 'Cột',
  'backend.table.selectAll': 'Chọn tất cả',
  'backend.table.selectRow': 'Chọn dòng',
}

const translate = ((key: string) => messages[key] ?? key) as Translator
translate.locale = 'vi'
translate.has = (key) => key in messages
translate.resolves = translate.has

/** The page as its route draws it, over the profiles `crm.gamification.list` would answer. */
const render = async (profiles: Row[], refresh: string | null, errors: string[] = []) => {
  const serve = {
    call: async () => ({ profiles, total: profiles.length }),
    allows: async () => true,
    localeOf: () => 'vi',
    translate: () => translate,
  } as unknown as ServeContext
  const url = new URL('http://localhost/admin/crm/leaderboard?lang=vi')
  const list = await listProps(serve, url, {} as IncomingMessage, leaderboardList)
  return renderToString(leaderboardScreen(translate, {}, { lang: 'vi', list, refresh, errors }))
}
const REFRESH = '/admin/crm/leaderboard?lang=vi'

test('crm leaderboard: uses ListPage with rank, metrics, profile links and localized refresh', async () => {
  const rendered = await render(
    [
      {
        id: 'gamification:admin',
        userId: 'admin',
        userName: 'Quản trị viên',
        rank: 1,
        points: 142,
        won: 1,
        lost: 2,
        assigned: 6,
        activitiesDone: 4,
        refreshedAt: '2026-08-27T09:30:00.000Z',
      },
      {
        id: 'gamification:sales',
        userId: 'sales north',
        userName: 'Kinh doanh miền Bắc',
        rank: 2,
        points: 98,
        won: 0,
        lost: 1,
        assigned: 5,
        activitiesDone: 3,
        refreshedAt: '2026-08-26T16:15:00.000Z',
      },
    ],
    REFRESH,
    ['Không thể tính lại dữ liệu'],
  )

  assert.equal(rendered.match(/data-ui="list-page-title"/g)?.length, 1)
  assert.doesNotMatch(rendered, /data-ui="form-page"/)
  assert.match(rendered, /2 người trong bảng/)
  assert.match(rendered, /data-ui="ft-cell"(?: class="[^"]*")? data-col="rank"[^>]*>.*?1/)
  assert.match(rendered, /data-ui="ft-cell"(?: class="[^"]*")? data-col="rank"[^>]*>.*?2/)
  assert.match(rendered, /data-ui="ft-cell"(?: class="[^"]*")? data-col="points"[^>]*>.*?142/)
  assert.match(rendered, /data-ui="ft-cell"(?: class="[^"]*")? data-col="won"[^>]*>.*?1/)
  assert.match(rendered, /data-ui="ft-cell"(?: class="[^"]*")? data-col="lost"[^>]*>.*?2/)
  assert.match(rendered, /data-ui="ft-cell"(?: class="[^"]*")? data-col="assigned"[^>]*>.*?6/)
  assert.match(rendered, /data-ui="ft-cell"(?: class="[^"]*")? data-col="activities"[^>]*>.*?4/)
  assert.match(rendered, /data-col="refreshed"[^>]*>.*?27\/0?8\/2026/)
  assert.match(rendered, /href="\/admin\/users\/admin\?lang=vi"/)
  assert.match(rendered, /href="\/admin\/users\/sales%20north\?lang=vi"/)
  assert.match(rendered, /action="\/admin\/crm\/leaderboard\?lang=vi"/)
  assert.match(rendered, /name="action" value="refresh"/)
  assert.match(rendered, /Tính lại/)
  assert.match(rendered, /Không thể tính lại dữ liệu/)
})

test('crm leaderboard: retains the empty state and the refresh action', async () => {
  const rendered = await render([], REFRESH)

  assert.match(rendered, /data-ui="list-page"/)
  assert.match(rendered, /data-ui="empty"/)
  assert.match(rendered, /Chưa có dữ liệu xếp hạng/)
  assert.match(rendered, /Tính lại để dựng bảng xếp hạng từ pipeline/)
  assert.match(rendered, /name="action" value="refresh"/)
})

test('crm leaderboard: a reader who may not recalculate gets no refresh form', async () => {
  const rendered = await render([], null)

  assert.doesNotMatch(rendered, /name="action" value="refresh"/)
})
