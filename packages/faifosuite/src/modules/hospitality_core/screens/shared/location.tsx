import type { RoomRow } from './room.tsx'

export type BuildingRow = {
  version?: number
  id: string
  propertyId: string
  code: string
  name: string
  sequence: number
  active: boolean
  floors?: Array<{ id?: string; active?: boolean }>
  rooms?: Array<{ id?: string; active?: boolean }>
}

export type BuildingDetail = BuildingRow & {
  property?: { code?: string; name?: string; active?: boolean; version?: number } | null
  floors: FloorRow[]
  rooms: RoomRow[]
}

export type FloorRow = {
  version?: number
  id: string
  propertyId: string
  buildingId: string
  code: string
  name: string
  sequence: number
  active: boolean
  building?: { code?: string; name?: string } | null
  rooms?: Array<{ id?: string; active?: boolean }>
}

export type FloorDetail = FloorRow & {
  property?: { code?: string; name?: string; active?: boolean; version?: number } | null
  building?: { id?: string; code?: string; name?: string; active?: boolean } | null
  rooms: RoomRow[]
}
