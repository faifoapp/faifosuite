import type { SetupForm } from '../setup-form.tsx'
import type { FloorRow } from '../shared/location.tsx'
import type { RoomRow } from '../shared/room.tsx'

export type LocationKind = 'building' | 'floor'

/** A building with its floors, or a floor with its rooms, as the page is drawn from it. */
export type LocationPage = {
  kind: LocationKind
  /** The page's path and query. Every link is built from it, so company, branches and language stay. */
  address: string
  locale: string
  id: string
  code: string
  name: string
  active: boolean
  version: number
  property: { id: string; name: string; version: number }
  /** The building a floor stands in. */
  building?: string
  activeFloors: number
  activeRooms: number
  /** What the location holds: floors of a building, rooms of a floor. */
  contents: { floors: FloorRow[] } | { rooms: RoomRow[] }
  form: SetupForm
  /** Why the last command was refused. */
  errors: string[]
  /** Set when the reader may archive or restore it; the key answers a repeated submit once. */
  lifecycleKey?: string
}
