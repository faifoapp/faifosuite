import type { Route, ServeContext } from '@faifoapp/ketjs'
import { optionalRead } from '../../backend/optional-read.ts'
import type { AnyRow } from '../../backend/screen.ts'

/**
 * What a purchase needs configured first, read as this viewer: the vendors (the group's own
 * companies are not vendors), the incoming operations, and the companies' currencies.
 */
export const purchaseSetup = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1]) => {
  const read = (fn: string) => optionalRead<AnyRow[]>(ctx, fn, {}, url, req, [])
  const [partners, companies, pickingTypes] = await Promise.all([
    read('partner.listPartners'),
    read('company.listCompanies'),
    read('stock.listPickingTypes'),
  ])
  const own = new Set(companies.map((row) => row.partnerId))
  return {
    companies,
    vendors: partners.filter((row) => !own.has(row.id)),
    pickingTypes: pickingTypes.filter((row) => row.code === 'incoming'),
  }
}
