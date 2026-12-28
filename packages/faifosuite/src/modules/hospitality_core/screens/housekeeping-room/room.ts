import type { CleaningTaskRow } from '../shared/housekeeping.tsx'
import type { RoomRow } from '../shared/room.tsx'
import type { RoomWork } from '../room-operations/work.ts'

export type RoomPageData = {
  /** The room, with the status its open block gives it. */
  room: RoomRow
  tasks: CleaningTaskRow[]
  /** The property's timezone. */
  timezone: string
  /** The page's own path and query: where its forms post. */
  address: string
  /** The board the reader came from. */
  back: string
  /** What the last command left to say. */
  status?: string | null
  errors: readonly string[]
  /** What a refused form held. */
  attempted?: Record<string, string>
  /** The room's operations, for a reader who may see them. */
  work?: RoomWork
  /** The guest in the room, for a reader who may see them. */
  guest?: { name: string | null; href?: string; move?: boolean }
  canSetStatus: boolean
  canAssign: boolean
}
