import type { PropertyContentData } from '../property-content/types.ts'
import type { SetupForm } from '../setup-form.tsx'
import type { BranchChoice, PropertyAddressOptions, PropertyDetail } from '../shared/property.tsx'

export type Item = Record<string, unknown>

/** What the server reads for the page, before it decides what this visit shows. */
export type PropertyWorkbench = {
  images?: Item[]
  photoTarget?: string | null
  buildings: Item[]
  floors: Item[]
  charges: Item[]
  locales: Item[]
  roomTypes: Item[]
  imageCount: number
  primaryImage: boolean
  history?: Item[]
  timezoneLocked?: boolean
  currency?: string | null
  branch?: BranchChoice | null
  addressOptions?: PropertyAddressOptions
  missingContent: Array<{ code: string; name?: string }>
}

export type Readiness = {
  types: number
  rooms: number
  rates: number
  staying: number
  upcoming: number
  /** Counted by the OTA extension, where a deployment installs it. */
  channels?: number
}

export const PROPERTY_SECTIONS = ['information', 'structure', 'fees', 'content'] as const
export type PropertySection = (typeof PROPERTY_SECTIONS)[number]
export type PropertyLifecycle = 'setup' | 'active' | 'stopped'

/** A building or a floor, with the key its archive or restore command is sent under. */
export type StructureItem = Item & { requestKey: string }

/** The one section on screen. The others are read again when their tab opens. */
export type PropertySectionData =
  | {
      kind: 'information'
      form: SetupForm
      /** Someone who may not save the profile is told so above it. */
      readOnly: boolean
      /** Set when the reader may turn room inspection on or off. */
      inspectionKey?: string
      /** Set when the reader may open, stop or reopen the property. */
      lifecycleKey?: string
    }
  | { kind: 'structure'; buildings: StructureItem[]; floors: StructureItem[] }
  | { kind: 'fees'; charges: Item[]; currency?: string | null }
  | { kind: 'content'; content: PropertyContentData }

/** A property's own page, as it is drawn. */
export type PropertyPage = {
  /** The page's path and query. Every link is built from it, so company, branches and language stay. */
  address: string
  locale: string
  property: Pick<PropertyDetail, 'id' | 'code' | 'name' | 'accommodationType' | 'timezone' | 'active'> & {
    version: number
    lifecycle: PropertyLifecycle
    inspectionRequired: boolean
  }
  branch?: string
  section: PropertySectionData
  readiness: Readiness
  imageCount: number
  missingContent: Array<{ code: string; name?: string }>
  /** What was changed, by whom and when, in the property's own time. */
  history: string[]
  can: Record<string, boolean>
  /** Why the last command was refused. */
  errors: string[]
}
