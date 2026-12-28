import type { RoomGuestAllocation } from '../../functions/room-guest-context.ts'
import type { RoomRow } from '../shared/room.tsx'
import type { RoomWork } from '../room-operations/work.ts'

type GuestAllocation = RoomGuestAllocation & { href?: string; action?: 'move' | 'review' | 'view' }

type SelectedRoom = RoomRow & {
  arrivingAt?: string | null
  departingAt?: string | null
  latestOperation?: { action: string; occurredAt: string; actorName: string | null } | null
  tasks: Array<{
    id: string
    code: string
    taskType: string
    state: string
    assigneeName: string | null
  }>
  block: {
    kind: string
    dateFrom: string
    dateTo: string
    plannedBackAt: string | null
    reason: string
  } | null
}

/** What `getRoomBoard` answers. */
export type RoomBoard = {
  property: { id: string; name: string; inspectionRequired: boolean; timezone: string } | null
  rows: Array<RoomRow & { arrivingAt?: string | null }>
  priority?: { count: number; first: { code: string; time: string } | null }
  selected: SelectedRoom | null
  total: number
  page: number
  pages: number
  query: { q?: string; floorId?: string; state?: string }
  counts: { state?: Record<string, number> }
}

export type RoomGuests = { allocations: GuestAllocation[]; partial: boolean }

export type RoomBoardPageData = {
  board: RoomBoard
  /** The board's own path and query, with the property it settled on. */
  address: string
  /** The property and floor pickers, which only the server can draw. */
  pickers: { property: string; floor: string }
  /** The query a filter form must send again to stay in the reader's scope. */
  scope: Record<string, string | string[]>
  /** The selected room's guests, for a reader who may see them. */
  guests?: RoomGuests
  /** The selected room's operations, for a reader who may see them. */
  work?: RoomWork
  /** Why the last command was refused. */
  errors: readonly string[]
  /** The reader may give the selected room a cleaning task. */
  canAssign?: boolean
}
