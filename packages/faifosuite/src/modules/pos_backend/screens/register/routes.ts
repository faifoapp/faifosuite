import { ORDERS_PATH, SESSIONS_PATH, posRecordHref } from '../../navigation.ts'
import { recordContextRoute, recordPageRoute, type PosRecordRoute } from '../../shared/record-route.tsx'
import { registerPageView } from './page.tsx'
import { readRegister } from './read.ts'
import { registerDefinition, type PosRegisterData } from './record.tsx'

const register: PosRecordRoute<PosRegisterData> = {
  definition: registerDefinition,
  island: 'pos.register',
  guide: 'register',
  active: SESSIONS_PATH,
  permission: 'pos.listOrders',
  read: readRegister,
  // The register has one form, so a submit that names no action is it.
  command: (action) => (['', 'create'].includes(action) ? 'register.create' : null),
  done: (page, { id }) => posRecordHref(ORDERS_PATH, id, page),
  render: registerPageView,
}

export const registerRoute = recordPageRoute(register)
export const registerContextRoute = recordContextRoute(register)
