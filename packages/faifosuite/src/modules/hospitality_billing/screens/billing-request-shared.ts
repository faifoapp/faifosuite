import { createHash } from 'node:crypto'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { seeOther } from '../../backend/forms.ts'

export type Called = { ok?: boolean }

export type Row = Record<string, unknown>

export const billingSearchFunctions = {
  apply: 'hospitality_billing.applySearchFilter',
  saveFavorite: 'hospitality_billing.saveSearchFavorite',
  deleteFavorite: 'hospitality_billing.deleteSearchFavorite',
  setDefaultFavorite: 'hospitality_billing.setDefaultSearchFavorite',
}

export const redirected = (url: URL, state: 'saved' | 'invoiced' | 'paid' | 'queued' | 'invalid') => {
  const params = new URLSearchParams(url.searchParams)
  params.set('status', state)
  return seeOther(`${url.pathname}?${params.toString()}`)
}

export const ruleResultRedirect = (url: URL, ok: boolean, values: Record<string, string | undefined>) => {
  const params = new URLSearchParams(url.searchParams)
  params.set('status', ok ? 'saved' : 'invalid')
  if (ok) {
    params.delete('create')
    params.delete('rule')
  } else params.set('create', '1')
  for (const [key, value] of Object.entries(values)) {
    if (!ok && value !== undefined) params.set(key, value)
    else params.delete(key)
  }
  return seeOther(`${url.pathname}?${params.toString()}`)
}

export const paymentId = (folioId: string, requestKey: string): string =>
  `folio-payment:${createHash('sha256').update(`${folioId}:${requestKey}`).digest('hex').slice(0, 24)}`

export const liquidityJournal = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
): Promise<string | null> => {
  const journals = (await ctx.call('account.listJournals', {}, url, req)) as Row[]
  const found = journals.find((row) => ['cash', 'bank'].includes(String(row.type)) && row.defaultAccountId)
  return found ? String(found.id) : null
}
