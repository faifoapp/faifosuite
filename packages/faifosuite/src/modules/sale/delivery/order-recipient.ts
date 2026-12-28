import type { Ctx } from '@faifoapp/ketjs'

/** A person who receives an order's goods and is not its buyer. */
export type OrderRecipient = {
  name: string
  phone: string | null
  street: string | null
  area: string | null
  province: string | null
  commune: string | null
}

export const ORDER_RECIPIENT_EFFECTS = ['write:sale.Order'] as const

/**
 * Writes who receives an order's goods, or with null that the buyer does. Production orders, delivery
 * slips and new parcels read it from the order, so a channel calls this in the transaction that keeps
 * its own copy. The caller has already decided the order is one it may write.
 */
export async function setOrderRecipient(ctx: Ctx, orderId: unknown, recipient: OrderRecipient | null) {
  await ctx.db.update(
    'sale.Order',
    { id: orderId },
    {
      recipientName: recipient?.name ?? null,
      recipientPhone: recipient?.phone ?? null,
      recipientStreet: recipient?.street ?? null,
      recipientArea: recipient?.area ?? null,
      recipientProvince: recipient?.province ?? null,
      recipientCommune: recipient?.commune ?? null,
    },
  )
}
