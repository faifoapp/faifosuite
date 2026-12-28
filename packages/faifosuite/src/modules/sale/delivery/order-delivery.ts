import { isDateText } from '@faifoapp/ketjs'
import type { Ctx, Row } from '@faifoapp/ketjs'
import { deliveryDay, deliveryPatch, deliveryRefusal, deliverySchedule } from './delivery-promise.ts'

/**
 * When an order is promised and what goes with it: the day, an hour or a span of hours in the
 * company's own clock, the words on the card and the words on the ribbon. Every writer of an order
 * takes them through here, so an order from chat, the website or the desk holds them the same way.
 *
 * `commitmentDate` stays the instant the promise starts, which is what lists sort by;
 * `commitmentWindow` keeps the hours as the customer said them ("09:00" or "09:00-11:00"), and null
 * says only the day was promised.
 */
export const DELIVERY_FIELDS = ['commitmentDate', 'commitmentWindow', 'cardMessage', 'ribbonText'] as const
export const DELIVERY_FIELD_INPUT = {
  commitmentDate: 'datetime?',
  commitmentWindow: 'text?',
  cardMessage: 'text?',
  ribbonText: 'text?',
} as const

export const CARD_MESSAGE_LIMIT = 1000
export const RIBBON_TEXT_LIMIT = 200

const WINDOW = /^((?:[01]\d|2[0-3]):[0-5]\d)(?:-((?:[01]\d|2[0-3]):[0-5]\d))?$/
const HOUR = /^(?:[01]\d|2[0-3]):[0-5]\d$/
const has = (args: Row, key: string) => Object.hasOwn(args, key) && args[key] !== undefined
const written = (value: unknown) => String(value ?? '').trim() || null

/** What a customer asked for, by day and hours, before it is an order: the website and chat take it so. */
export type AskedDelivery = {
  ok: true
  /** The fields of the order to write; empty when nothing was asked. */
  fields: { commitmentDate?: string; commitmentWindow?: string | null }
}
export type AskedDeliveryIssue = { ok: false; field: 'date' | 'from' | 'to'; code: AskedDeliveryCode }
export type AskedDeliveryCode = 'invalidDate' | 'pastDate' | 'needsDate' | 'needsFrom' | 'invalidHours'

/** Reads a day and its hours as asked; `today` is the company's own day. */
export function askedDelivery(
  asked: { date?: unknown; from?: unknown; to?: unknown },
  today: string,
): AskedDelivery | AskedDeliveryIssue {
  const [date, start, end] = [written(asked.date), written(asked.from), written(asked.to)]
  if (!date) {
    if (start || end) return { ok: false, field: 'date', code: 'needsDate' }
    return { ok: true, fields: {} }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isDateText(date))
    return { ok: false, field: 'date', code: 'invalidDate' }
  if (date < today) return { ok: false, field: 'date', code: 'pastDate' }
  if (end && !start) return { ok: false, field: 'from', code: 'needsFrom' }
  if (start && !HOUR.test(start)) return { ok: false, field: 'from', code: 'invalidHours' }
  if (end && (!HOUR.test(end) || end <= start!)) return { ok: false, field: 'to', code: 'invalidHours' }
  return {
    ok: true,
    fields: { commitmentDate: date, commitmentWindow: start ? (end ? `${start}-${end}` : start) : null },
  }
}

export type DeliveryFields = { ok: true; patch: Row } | { ok: false; refused: Row }

/** What to write on the order for the fields the caller named; `order` is what it holds now. */
export async function deliveryFields(ctx: Ctx, args: Row, order: Row): Promise<DeliveryFields> {
  const refuse = (field: string, code: string): DeliveryFields => ({
    ok: false,
    refused: deliveryRefusal(field, code),
  })
  const refused = await deliveryPatch(ctx, args, order)
  if (refused) return { ok: false, refused }

  const patch: Row = {}
  for (const [field, limit, code] of [
    ['cardMessage', CARD_MESSAGE_LIMIT, 'cardTooLong'],
    ['ribbonText', RIBBON_TEXT_LIMIT, 'ribbonTooLong'],
  ] as const) {
    if (!has(args, field)) continue
    const text = written(args[field])
    if (text && text.length > limit) return refuse(field, code)
    patch[field] = text
  }

  const datePassed = has(args, 'commitmentDate')
  const windowPassed = has(args, 'commitmentWindow')
  if (!datePassed && !windowPassed) return { ok: true, patch }

  const date = datePassed ? args.commitmentDate : order.commitmentDate
  const given = windowPassed ? written(args.commitmentWindow) : null
  if (!date) {
    if (given) return refuse('commitmentWindow', 'windowNeedsDate')
    if (datePassed) Object.assign(patch, { commitmentDate: null, commitmentWindow: null })
    return { ok: true, patch }
  }

  const start = await deliverySchedule(ctx, date)
  // A caller that sends back the instant it read, or a new day alone, keeps the hours promised;
  // another exact instant replaces them.
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(date))
  const unchanged =
    order.commitmentDate != null && Date.parse(String(order.commitmentDate)) === Date.parse(start)
  const window = windowPassed ? given : dayOnly || unchanged ? written(order.commitmentWindow) : null
  if (!window) {
    // Taking the hours back leaves the day; an instant given without hours stays as it was given.
    patch.commitmentDate =
      windowPassed && order.commitmentWindow
        ? await deliverySchedule(ctx, await deliveryDay(ctx, date))
        : start
    patch.commitmentWindow = null
    return { ok: true, patch }
  }
  const hours = WINDOW.exec(window)
  if (!hours || (hours[2] && hours[2] <= hours[1]!)) return refuse('commitmentWindow', 'windowInvalid')
  patch.commitmentDate = await deliverySchedule(ctx, await deliveryDay(ctx, date), hours[1])
  patch.commitmentWindow = window
  return { ok: true, patch }
}
