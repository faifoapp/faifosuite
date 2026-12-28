// Reads one folio for its page: the record, what billing says of it, what this reader may do and the page's words.
import { randomUUID } from 'node:crypto'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { messages as billingMessages } from '../../../hospitality_billing/messages.ts'
import { messages } from '../../messages.ts'
import { HOSPITALITY_RECORD_LABELS } from '../../records/config.ts'
import { hospitalityRecordBack, hospitalityScopedHref } from '../scoped-href.ts'
import type { FolioPageData, Row } from './context.ts'
import { FOLIOS_PATH, folioPath } from './paths.ts'

type Req = Parameters<Route>[1]

const ABILITIES = {
  charge: 'hospitality_core.postFolioServiceCharge',
  void: 'hospitality_core.voidCharge',
  adjust: 'hospitality_core.adjustCharge',
  invoice: 'hospitality_billing.invoiceFolio',
  payment: 'hospitality_billing.recordFolioPayment',
  finance: 'hospitality_billing.getFolioFinanceWorkspace',
  repairRule: 'hospitality_billing.saveChargeRule',
  repairJournal: 'account.saveJournal',
  readStay: 'hospitality_core.getStay',
  readReservation: 'hospitality_core.getReservationWorkspace',
}
const CORE_WORDS =
  /^(policy\.|collection\.lookup\.|folioPage\.|folio\.|folioState\.|charge\.|chargeState\.|validation\.)/
const BILLING_WORDS = /^(workspace\.|blocker\.|validation\.)/
/** What one opening of the page adds to its address; a reload of the page starts without it. */
const ONE_VISIT = ['status', 'dialog', 'action', 'finance']
const SCOPE = ['company', 'companies', 'branch', 'branches', 'lang']

const wordsOf = (locale: 'vi' | 'en', _: (key: string) => string) => {
  const words: Record<string, string> = { ...HOSPITALITY_RECORD_LABELS[locale] }
  const add = (module: string, own: Record<string, unknown>, wanted: RegExp) => {
    for (const key of Object.keys(own))
      if (wanted.test(key)) words[`${module}.${key}`] = _(`${module}.${key}`)
  }
  add('hospitality_core', messages[locale], CORE_WORDS)
  add('hospitality_billing', billingMessages[locale], BILLING_WORDS)
  return words
}

/** The page that repairs a reason the folio cannot be invoiced, for a reader who may open it. */
const repairOf = (code: string, record: Row, can: Record<string, boolean>): string | null => {
  const stay = ((record.stays as { rows?: Row[] }).rows ?? [])[0]
  if (code === 'charge_rule_missing' && can.repairRule) return '/admin/hospitality/billing/rules'
  if (code === 'journal_missing' && can.repairJournal)
    return recordModalCreateHref('/admin/accounting/journals', { kind: 'account.journal' })
  if (code === 'folio_without_charges' && can.charge && record.state === 'open')
    return `${folioPath(String(record.id))}?dialog=charge`
  if (code === 'folio_open' && stay?.id && can.readStay)
    return `/admin/hospitality/stays/${encodeURIComponent(String(stay.id))}`
  if (code === 'folio_without_guest' && stay?.reservationId && can.readReservation)
    return `/admin/hospitality/reservations/${encodeURIComponent(String(stay.reservationId))}`
  return null
}

export type FolioEnvelope = { data: FolioPageData; messages: Record<string, string> }

/** The folio as its page draws it, or null when this reader has no such folio. */
export const readFolio = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  id: string,
): Promise<FolioEnvelope | null> => {
  const pageOf = (name: string) => Number(url.searchParams.get(name)) || 1
  const { record } = (await ctx.call(
    'hospitality_core.getFolioWorkspace',
    {
      id,
      chargePage: pageOf('chargePage'),
      stayPage: pageOf('stayPage'),
      chargeId: url.searchParams.get('chargeId') || undefined,
    },
    url,
    req,
  )) as { record: Row | null }
  if (!record) return null
  const locale = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
  const can: Record<string, boolean> = {}
  for (const [ability, fn] of Object.entries(ABILITIES)) can[ability] = await ctx.allows(fn, url, req)
  const { record: finance } = can.finance
    ? ((await ctx.call(
        'hospitality_billing.getFolioFinanceWorkspace',
        { folioId: record.id, page: pageOf('paymentPage') },
        url,
        req,
      )) as { record: Row | null })
    : { record: null }
  if (finance)
    finance.blockers = ((finance.blockers ?? []) as Row[]).map((blocker) => {
      const href = repairOf(String(blocker.code), record, can)
      return { ...blocker, repairHref: href && hospitalityScopedHref(url, href) }
    })
  const page = new URL(url)
  page.pathname = folioPath(String(record.id))
  for (const key of ONE_VISIT) page.searchParams.delete(key)
  const register = hospitalityScopedHref(
    url,
    `${FOLIOS_PATH}?property=${encodeURIComponent(String(record.propertyId))}`,
  )
  return {
    data: {
      record,
      finance,
      can,
      locale,
      commandKey: randomUUID(),
      backHref: hospitalityRecordBack(url.pathname + url.search, register),
      refreshHref: page.pathname + page.search,
      scope: new URLSearchParams([...url.searchParams].filter(([key]) => SCOPE.includes(key))).toString(),
    },
    messages: wordsOf(locale, ctx.translate(locale)),
  }
}
