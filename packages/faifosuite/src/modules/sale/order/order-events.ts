import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import type { Ctx, Row } from '@faifoapp/ketjs'
import { companyKey } from '../shared/scope.ts'

/**
 * Writing one `sale.OrderEvent`. Kept apart from `order-history.ts`, which reads customers and so
 * the rest of Sale: a command that only records its event imports this leaf and no cycle.
 */
export type OrderEventInput = {
  action: string
  relatedId?: unknown
  reason?: unknown
  details?: Row
  /** A fact that may be recorded twice (a retried receipt) names itself so the second is dropped. */
  key?: string
}

export type Running = { recorded: Set<string> }
export const running = new AsyncLocalStorage<Running>()

export const ORDER_EVENT_EFFECTS = ['write:sale.OrderEvent'] as const

export async function recordOrderEvent(ctx: Ctx, orderId: unknown, event: OrderEventInput) {
  if (!orderId) return
  const row = {
    id: companyKey(ctx, 'sale-order-event', event.key ?? randomUUID()),
    orderId: String(orderId),
    action: event.action,
    actorId: ctx.actor ?? null,
    relatedId: event.relatedId == null || event.relatedId === '' ? null : String(event.relatedId),
    reason: event.reason == null ? null : String(event.reason).trim().slice(0, 500) || null,
    details: event.details ?? {},
    occurredAt: new Date().toISOString(),
  }
  await (event.key ? ctx.db.insertIfAbsent('sale.OrderEvent', row) : ctx.db.insert('sale.OrderEvent', row))
  running.getStore()?.recorded.add(String(orderId))
}
