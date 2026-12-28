import type { Route } from '@faifoapp/ketjs'
import { seeOther } from '../backend/forms.ts'

/**
 * A cross-origin POST carries the signed-in user's session cookie without their
 * intent, and every write behind these routes acts on money, stock or customer
 * records. Refused the way user_backend, company_backend, oauth_backend,
 * product_backend and stock_backend already refuse it.
 */
export const crossSite = (req: Parameters<Route>[1]): boolean => {
  const origin = req.headers.origin as string | undefined
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

/**
 * Carry the first rejected field back to the screen. The old redirect set
 * `invalid=1`, which nothing read, so every refused action — a missing vendor, a
 * unit that does not fit the product, a bill with nothing left to bill — landed
 * on an unchanged page with no message at all.
 */
export const redirect = (result: unknown, ok: string, rejected = ok) => {
  const held = result as { ok?: boolean; errors?: Array<{ field?: string }> }
  if (held.ok) return seeOther(ok)
  const field = held.errors?.[0]?.field
  const query = `invalid=${encodeURIComponent(field ?? '1')}`
  return seeOther(`${rejected}${rejected.includes('?') ? '&' : '?'}${query}`)
}
