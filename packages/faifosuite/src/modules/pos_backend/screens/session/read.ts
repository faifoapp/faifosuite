import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { formatDateTime } from '../../../../ui/date-format.ts'
import { formatMoney, formatNumber } from '../../../../ui/index.ts'
import { timezoneOf, viewerOf, type AnyRow, type Req } from '../../../backend/screen.ts'
import { allowedCommands } from '../../commands.ts'
import { SESSIONS_PATH, posRecordBack, posScopedHref, registerPath } from '../../navigation.ts'
import type { PosField } from '../../shared/fields.tsx'
import { customerNames, labelOf, listOf, namesOf, orderRows, posLang } from '../../shared/read.ts'
import type { PosSessionData } from './record.tsx'

const closeFields = (_: Translator): PosField[] => [
  { name: 'closingCash', label: _('pos_backend.field.closingCash'), kind: 'amount', required: true },
  {
    name: 'varianceReason',
    label: _('pos_backend.field.varianceReason'),
    kind: 'notes',
    help: _('pos_backend.field.varianceReasonHelp'),
  },
  { name: 'closingNotes', label: _('pos_backend.field.closingNotes'), kind: 'notes' },
]

/** One shift: its cash, its orders, and the next step its state allows this viewer. */
export const readSession = async (ctx: ServeContext, url: URL, req: Req, id: string, _: Translator) => {
  const session = (await ctx.call('pos.getSession', { id }, url, req)) as AnyRow | null
  if (!session) return null
  const orders = (session.orders as AnyRow[] | undefined) ?? []
  const state = String(session.state)
  const title = String(session.name)
  const back = posRecordBack(SESSIONS_PATH, url)
  const [names, configs, companies, viewer, timeZone, may, register] = await Promise.all([
    customerNames(ctx, url, req, orders),
    listOf(ctx, url, req, 'pos.listConfigs'),
    listOf(ctx, url, req, 'company.listCompanies'),
    viewerOf(ctx, url, req),
    timezoneOf(ctx, url, req),
    allowedCommands(ctx, url, req, ['session.open', 'session.closing', 'session.close']),
    ctx.allows('pos.listOrders', url, req),
  ])
  const currency =
    orders[0]?.currency ?? companies.find((company) => company.id === viewer?.company)?.currency
  const money = (value: unknown) => formatMoney(_, value, currency)
  const fact = (name: string, value: string) => ({ id: name, label: _(`pos_backend.field.${name}`), value })
  const data: PosSessionData = {
    lang: posLang(_),
    back,
    revision: Number(session.revision ?? 0),
    title,
    state,
    stateLabel: labelOf(_, 'sessionState', state),
    facts: [
      fact('config', namesOf(configs).get(String(session.configId)) ?? String(session.configId)),
      fact(
        'startAt',
        session.startAt
          ? formatDateTime(_.locale, session.startAt as string | Date, {
              dateStyle: 'short',
              timeStyle: 'short',
              timeZone,
            })
          : '—',
      ),
      fact('orders', formatNumber(_.locale, orders.length)),
      fact('openingCash', money(session.cashRegisterBalanceStart)),
      fact('expectedCash', money(session.cashRegisterBalanceEnd)),
      ...(['closed', 'pending_approval'].includes(state)
        ? [
            fact('closingCash', money(session.cashRegisterBalanceEndReal)),
            fact('difference', money(session.cashRegisterDifference)),
            ...(session.varianceReason ? [fact('varianceReason', String(session.varianceReason))] : []),
          ]
        : []),
    ],
    orders: orderRows(_, orders, names, url),
    closeFields: state === 'closing_control' && may['session.close'] ? closeFields(_) : null,
    registerHref:
      state === 'opened' && register ? posScopedHref(registerPath(encodeURIComponent(id)), url) : null,
    can: {
      open: state === 'opening_control' && may['session.open'],
      closing: state === 'opened' && may['session.closing'],
    },
  }
  return { data }
}
