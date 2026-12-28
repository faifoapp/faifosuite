import { eq, from, inArray } from '@faifoapp/ketjs'
import type { Ctx, Row } from '@faifoapp/ketjs'
import { civilDate } from '../../company/civil-date.ts'
import { company, ours } from '../shared/scope.ts'

/**
 * What an order asks of whoever makes and hands over its goods: the day in the company's calendar,
 * the hours in its clock, the words for the card and the ribbon, and who receives them when that is
 * not the buyer. Production orders and delivery
 * slips read it from the order each time rather than keep a copy, so all three always say the same.
 */
export type DeliveryInstructions = {
  day: string | null
  window: string | null
  cardMessage: string | null
  ribbonText: string | null
  /** Present only on an order whose recipient is not its buyer. */
  recipientName?: string
  recipientPhone?: string | null
  /** The recipient's street, ward and province on one line. */
  recipientAddress?: string | null
}

export const DELIVERY_INSTRUCTION_EFFECTS = ['read:sale.Order', 'read:company.Company'] as const

const CHUNK = 200
const text = (value: unknown) => (value == null || value === '' ? null : String(value))

export async function accountingZone(ctx: Ctx): Promise<string> {
  const row = ctx.scope.company
    ? (await ctx.db.select('company.Company', { id: ctx.scope.company }))[0]
    : undefined
  return String(row?.accountingTimezone || 'Asia/Ho_Chi_Minh')
}

export const instructionsOf = (order: Row, zone: string): DeliveryInstructions => ({
  day: order.commitmentDate ? civilDate(String(order.commitmentDate), zone) : null,
  window: text(order.commitmentWindow),
  cardMessage: text(order.cardMessage),
  ribbonText: text(order.ribbonText),
  ...(order.recipientName
    ? {
        recipientName: String(order.recipientName),
        recipientPhone: text(order.recipientPhone),
        recipientAddress: [order.recipientStreet, order.recipientArea].filter(Boolean).join(', ') || null,
      }
    : {}),
})

/** The instructions of these orders by id; empty where the deployment has no sales. */
export async function deliveryInstructions(
  ctx: Ctx,
  orderIds: readonly unknown[],
  zone?: string,
): Promise<Map<string, DeliveryInstructions>> {
  const ids = [...new Set(orderIds.filter((id) => id != null).map(String))]
  const found = new Map<string, DeliveryInstructions>()
  if (!ids.length || !ctx.manifest.models['sale.Order']) return found
  const calendar = zone ?? (await accountingZone(ctx))
  const O = ctx.table('sale.Order')
  for (let at = 0; at < ids.length; at += CHUNK)
    for (const order of await ctx.db.all(
      from(O)
        .select(
          O.id,
          O.commitmentDate,
          O.commitmentWindow,
          O.cardMessage,
          O.ribbonText,
          O.recipientName,
          O.recipientPhone,
          O.recipientStreet,
          O.recipientArea,
        )
        .where(eq(O.companyId, company(ctx)), inArray(O.id, ids.slice(at, at + CHUNK))),
    ))
      found.set(String(order.id), instructionsOf(order as Row, calendar))
  return found
}

export const MOVE_INSTRUCTION_EFFECTS = [...DELIVERY_INSTRUCTION_EFFECTS, 'read:sale.OrderLine'] as const

/** The instructions of the order these stock moves serve, or null when they serve none. */
export async function instructionsForMoves(ctx: Ctx, moves: readonly Row[], zone?: string) {
  if (!ctx.manifest.models['sale.Order']) return null
  const lineId = moves.find((move) => move.saleLineId)?.saleLineId
  const line = lineId ? (await ours(ctx, 'sale.OrderLine', { id: lineId }))[0] : undefined
  if (!line) return null
  return (await deliveryInstructions(ctx, [line.orderId], zone)).get(String(line.orderId)) ?? null
}
