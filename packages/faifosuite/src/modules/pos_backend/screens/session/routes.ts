import { SESSIONS_PATH } from '../../navigation.ts'
import { recordContextRoute, recordPageRoute, type PosRecordRoute } from '../../shared/record-route.tsx'
import { readSession } from './read.ts'
import { sessionDefinition, type PosSessionData } from './record.tsx'

const session: PosRecordRoute<PosSessionData> = {
  definition: sessionDefinition,
  island: 'pos.session',
  guide: 'session',
  active: SESSIONS_PATH,
  permission: 'pos.getSession',
  read: readSession,
  command: (action) => (['open', 'closing', 'close'].includes(action) ? `session.${action}` : null),
  done: (page) => page.pathname + page.search,
}

export const sessionRoute = recordPageRoute(session)
export const sessionContextRoute = recordContextRoute(session)
