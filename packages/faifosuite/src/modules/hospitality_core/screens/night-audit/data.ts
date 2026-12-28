// What the night audit page is drawn from. The server reads it for a direct visit and for the browser alike, so it
// holds only plain values the page shows.
import { hospitalityScopedHref } from '../scoped-href.ts'

export const NIGHT_AUDIT_PATH = '/admin/hospitality/night-audit'

export type NightAuditPreview = {
  inHouseCount: number
  roomNightCount: number
  heldCount: number
  serviceDue: number
  rentDue: number
  estimatedAmount: string | number
}

export type NightAuditRun = {
  id: string
  auditDate: string
  state: string
  heldCount: number
  roomNightCount: number
  inHouseCount: number
  servicePosted: number
  rentPosted: number
  totalAmount: string | number
  attempt: number
}

export type NightAuditArrival = {
  id: string
  code: string
  guest: string
  guaranteeKind: string
  guaranteeValid?: boolean
  version: number
  choice: string | null
  editable: boolean
}

export type NightAuditWorkbench = {
  businessDate: string
  propertyVersion: number
  timezone: string
  closing: boolean
  runState: string | null
  canClose: boolean
  pending: number
  noticeAttention?: number
  stockUnknown?: number | null
  arrivals: NightAuditArrival[]
}

/** One property's business date, as this reader may see and change it. */
export type NightAuditDay = {
  workbench: NightAuditWorkbench
  propertyId: string
  auditDate: string
  /** The page's address: its links and forms keep the scope, property and date it names. */
  href: string
  requestKey: string
  canDecide: boolean
  canClose: boolean
  /** Whether the reader may open a reservation and record its guarantee there. */
  canRepairGuarantee: boolean
  /** The choice a refused form sent, shown again on its own arrival. */
  draft?: { reservationId: string; choice: 'hold' | 'no_show' }
  noticeHref?: string
  stockHref?: string
}

export type NightAuditData = {
  locale: string
  href: string
  status: string | null
  properties: Array<{ id: string; code?: string; name: string }>
  auditDate: string
  today: string
  /** Absent when the reader has no property. */
  selected?: { preview: NightAuditPreview; runs: NightAuditRun[]; day: NightAuditDay }
}

const COMMAND_RESULT = ['step', 'status', 'arrival', 'choice']

export const pageUrl = (href: string) => new URL(href, 'http://hospitality.local')

/** The page's own address, without what one command left in it. */
export const restingUrl = (href: string) => {
  const url = pageUrl(href)
  for (const key of COMMAND_RESULT) url.searchParams.delete(key)
  return url
}

export const localHref = (url: URL) => url.pathname + url.search

/** The reservation's guarantee dialog; its Back returns to this property and date. */
export const guaranteeHref = (day: NightAuditDay, reservationId: string) => {
  const back = restingUrl(day.href)
  back.searchParams.set('property', day.propertyId)
  back.searchParams.set('auditDate', day.auditDate)
  const query = new URLSearchParams({ dialog: 'guarantee', returnTo: localHref(back) })
  return scopedFrom(day.href, `/admin/hospitality/reservations/${encodeURIComponent(reservationId)}?${query}`)
}

/** Another Hospitality page, in the scope and language of this one. */
export const scopedFrom = (href: string, destination: string) =>
  hospitalityScopedHref(pageUrl(href), destination)
