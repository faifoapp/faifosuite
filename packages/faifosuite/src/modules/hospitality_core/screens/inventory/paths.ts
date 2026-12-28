import type { InventoryWorkbench } from './data.ts'

/** The query of an open dialog or a finished command; a link to the page itself drops it. */
const MOMENTARY = ['dialog', 'roomType', 'date', 'status', 'action']

/** The page's address as a URL to read; the host is never part of a link. */
export const inventoryUrl = (address: string) => new URL(address, 'http://hospitality.local')

export const wantsRulesDialog = (url: URL) =>
  url.searchParams.get('dialog') === 'rules' || url.searchParams.get('action') === 'restriction'

/** Links of the page on the week and property it shows, with `changes` applied; null removes a parameter. */
export const inventoryLinks =
  (url: URL, record: InventoryWorkbench | null) =>
  (changes: Record<string, string | number | null> = {}) => {
    const next = new URL(url)
    for (const key of MOMENTARY) next.searchParams.delete(key)
    if (record) {
      next.searchParams.set('property', record.property.id)
      next.searchParams.set('from', record.from)
      next.searchParams.set('page', String(record.page))
    }
    for (const [key, value] of Object.entries(changes))
      value === null ? next.searchParams.delete(key) : next.searchParams.set(key, String(value))
    return next.pathname + next.search
  }

export type InventoryLinks = ReturnType<typeof inventoryLinks>

/** Native fragments return keyboard focus to the actual matrix cell or the page command. */
export const inventoryCellId = (roomType: string, date: string) => `inventory-cell-${roomType}-${date}`

export function inventoryReturnHash(current: URL) {
  const roomType = current.searchParams.get('roomType')
  const date = current.searchParams.get('date')
  const target =
    roomType && roomType.length <= 200 && /^\d{4}-\d{2}-\d{2}$/.test(date ?? '')
      ? inventoryCellId(roomType, date!)
      : 'inventory-change'
  return `#${encodeURIComponent(target)}`
}
