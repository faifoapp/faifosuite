import { formatDateTime } from '../../../../ui/date-format.ts'
import { timezoneOf, type AnyRow } from '../../../backend/screen.ts'
import type { PosList } from '../../shared/list.ts'
import { listOf, namesOf } from '../../shared/read.ts'
import { sessionCreate } from '../session-create/routes.ts'
import { sessionListView } from './columns.ts'
import { posSessionListSearch } from './spec.ts'

export const sessionsList: PosList = {
  ...sessionListView,
  spec: posSessionListSearch,
  permission: 'pos.listSessions',
  creates: [{ step: 'new', permission: 'pos.createSession', label: 'pos_backend.action.createSession' }],
  post: sessionCreate.page,
  view: (_, row) => ({
    id: String(row.id),
    name: String(row.name),
    config: String(row.configName ?? row.configId),
    state: String(row.state),
    start: String(row.startLabel),
  }),
  rows: async (ctx, url, req, _) => {
    const [sessions, configs, timeZone] = await Promise.all([
      ctx.call('pos.listSessions', {}, url, req) as Promise<AnyRow[]>,
      listOf(ctx, url, req, 'pos.listConfigs'),
      timezoneOf(ctx, url, req),
    ])
    const names = namesOf(configs)
    return sessions.map((row) => {
      const start = row.startAt ? new Date(row.startAt as string | Date) : null
      return {
        ...row,
        configName: names.get(String(row.configId)),
        startAt: start?.toISOString() ?? '',
        // A filter names a day of the reader's calendar, and the list shows that same day.
        startDay: start ? formatDateTime('en-CA', start, { dateStyle: 'short', timeZone }) : '',
        startLabel: start
          ? formatDateTime(_.locale, start, { dateStyle: 'short', timeStyle: 'short', timeZone })
          : '—',
      }
    })
  },
}
