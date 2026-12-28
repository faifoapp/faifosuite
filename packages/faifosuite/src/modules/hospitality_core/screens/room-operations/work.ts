// The operations on one room, as the room board and the room's page draw them. The server reads this
// (`read.ts`) and the browser draws it, so it holds data only.
export type RoomOperationsRecord = {
  room: {
    id: string
    code: string
    status: string
    active: boolean
    version: number | null
    propertyId: string
  } | null
  property: { id: string; timezone: string; inspectionRequired: boolean } | null
  blocks: Array<{
    id: string
    kind: string
    dateFrom: string
    dateTo: string
    reason: string
    plannedBackAt: string | null
  }>
  history: Array<{
    id: string
    action: string
    actorId: string | null
    actorName?: string | null
    occurredAt: string
    details: Record<string, unknown>
  }>
}

export type RoomCapabilities = Partial<
  Record<'blockRoom' | 'reopenRoom' | 'inspectRoom' | 'completeRoomCleaning', boolean>
>

export type RoomWork = {
  room: NonNullable<RoomOperationsRecord['room']>
  property: NonNullable<RoomOperationsRecord['property']>
  blocks: RoomOperationsRecord['blocks']
  history: RoomOperationsRecord['history']
  can: RoomCapabilities
  /** The page's own path and query: where the forms post and the dialogs open. */
  address: string
  /** Today at the property, not at the reader. */
  today: string
  /** Makes one command run once, however often its form is sent. */
  requestKey: string
  errors: readonly string[]
  /** What a refused form held. */
  attempted?: Record<string, string>
}

/** Addresses are drawn as path and query, so the origin only completes them for `URL`. */
export const pageUrl = (address: string) => new URL(address, 'http://hospitality.local')

const withoutDialog = (address: string) => {
  const url = pageUrl(address)
  url.searchParams.delete('dialog')
  url.searchParams.delete('kind')
  return url
}

/** The page with no dialog open. */
export const closedHref = (address: string) => {
  const url = withoutDialog(address)
  return url.pathname + url.search
}

/** The page with one of the room's dialogs open. */
export const dialogHref = (address: string, dialog: string, kind?: string) => {
  const url = withoutDialog(address)
  url.searchParams.set('dialog', dialog)
  if (kind) url.searchParams.set('kind', kind)
  return url.pathname + url.search
}

/** The commands a room's status allows a reader who holds them. */
export const roomCommands = (status: string, blocked: boolean, can: RoomCapabilities) => ({
  reopen: blocked && can.reopenRoom === true,
  cleaned: !blocked && can.completeRoomCleaning === true && ['dirty', 'cleaning'].includes(status),
  inspect: !blocked && can.inspectRoom === true && status === 'inspection',
  block: !blocked && can.blockRoom === true && !['occupied', 'maintenance', 'out_of_order'].includes(status),
})
