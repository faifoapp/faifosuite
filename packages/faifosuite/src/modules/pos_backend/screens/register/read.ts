import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { choices, type AnyRow, type Req } from '../../../backend/screen.ts'
import { allowedCommands } from '../../commands.ts'
import { ORDERS_PATH, SESSIONS_PATH, posRecordHref } from '../../navigation.ts'
import { customerNames, invoiceToField, listOf, orderRows, posLang } from '../../shared/read.ts'
import type { PosRegisterData } from './record.tsx'

/** The register of one shift: the orders it holds and, for whoever may sell, the form for the next. */
export const readRegister = async (ctx: ServeContext, url: URL, req: Req, id: string, _: Translator) => {
  const [session, may] = await Promise.all([
    ctx.call('pos.getSession', { id }, url, req) as Promise<AnyRow | null>,
    allowedCommands(ctx, url, req, ['register.create']),
  ])
  if (!session) return null
  const creates = may['register.create']
  const [orders, customers] = await Promise.all([
    ctx.call('pos.listOrders', { sessionId: id }, url, req) as Promise<AnyRow[]>,
    creates ? listOf(ctx, url, req, 'partner.listPartners') : [],
  ])
  const names = await customerNames(ctx, url, req, orders)
  const title = _('pos_backend.register.title')
  const back = posRecordHref(SESSIONS_PATH, id, url)
  // The id is filled in once the order exists, so its slot is left as it is written.
  const orderHref = posRecordHref(ORDERS_PATH, 'ID', url).replace(`${ORDERS_PATH}/ID`, `${ORDERS_PATH}/{id}`)
  const data: PosRegisterData = {
    lang: posLang(_),
    back,
    title,
    orders: orderRows(_, orders, names, url),
    createFields: creates
      ? [
          {
            name: 'partnerId',
            label: _('pos_backend.field.customer'),
            kind: 'relation',
            options: choices(customers),
          },
          invoiceToField(_, null),
        ]
      : null,
    orderHref,
  }
  return {
    data,
  }
}
