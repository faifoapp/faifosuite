// What the inventory page is drawn from. All of it is JSON: the server sends the same data to a document
// and to a client page.

export type InventoryNight = {
  date: string
  total: number
  sold: number
  blocked: number
  available: number
  expectedSold?: number
  drift?: number | null
  reconciliation?: 'matched' | 'drift' | 'retry'
  totalManual: boolean
  minLos: number
  maxLos: number
  stopSell: boolean
  closedToArrival: boolean
  closedToDeparture: boolean
}

export type InventoryRoomType = {
  id: string
  name: string
  code: string
  physical: number
  nights: InventoryNight[]
}

export type InventoryWorkbench = {
  property: { id: string; name: string; version: number; active: boolean }
  today: string
  from: string
  to: string
  days: string[]
  roomTypes: InventoryRoomType[]
  total: number
  page: number
  pages: number
  reconciliation?: { checked: number; drifted: number; retry: number; checkedAt: string }
}

export type InventoryError = {
  field?: string
  code: string
  messageKey?: string
  params?: Record<string, string | number>
}

export type InventoryPage = {
  /** The page's path and query. The view builds every link from it, so company, branches and language stay. */
  address: string
  record: InventoryWorkbench | null
  canChange: boolean
  canReconcile: boolean
  /** One key per command form, made by the server, so a repeated submit is answered once. */
  requestKeys: { change: string; reconcile: string }
  /** What was typed in a refused rule change. */
  draft?: Record<string, string>
  errors: InventoryError[]
  reconciliationErrors: InventoryError[]
  /** The relation pickers, drawn by the server. */
  propertyControl?: string
  roomTypeControl?: string
}
