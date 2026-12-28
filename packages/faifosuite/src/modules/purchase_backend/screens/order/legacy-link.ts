import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { readRecordModalTarget } from '../../../../ui/record-islands.tsx'
import { seeOther } from '../../../backend/forms.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { purchaseOrderHref, purchaseOrderList } from '../../order-navigation.ts'

/** An address from when orders opened in a modal over the list leads to the order's own page. */
export const legacyOrderLink = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1]) => {
  const target = readRecordModalTarget(url)
  if (target?.kind !== 'purchase.order') return null
  const creating = target.id === 'new'
  if (!(await ctx.allows(creating ? 'purchase.createOrder' : 'purchase.getOrder', url, req)))
    return text('Forbidden', { status: 403 })
  const order = creating
    ? null
    : ((await ctx.call('purchase.getOrder', { id: target.id }, url, req)) as AnyRow | null)
  if (!creating && !order) return text('Not found', { status: 404 })
  const collection = new URL(url)
  for (const key of ['record', 'recordTab', 'tab', 'dialog', 'dialogId']) collection.searchParams.delete(key)
  const destination = new URL(
    purchaseOrderHref(
      url,
      purchaseOrderList(order?.state),
      target.id,
      `${collection.pathname}${collection.search}`,
    ),
    url,
  )
  if (target.tab) destination.searchParams.set('tab', target.tab)
  if (target.dialog) destination.searchParams.set('dialog', target.dialog)
  return seeOther(`${destination.pathname}${destination.search}`)
}
