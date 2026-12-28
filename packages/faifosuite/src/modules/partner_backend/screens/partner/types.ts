import type { RelationSelectConfig } from 'faifo-design'

export type PartnerRole = 'customer' | 'supplier' | 'employee'

export type AddressRow = {
  id: string
  use: string
  street1: string
  street2?: string | null
  locality?: string | null
  postalCode?: string | null
  countryCode: string
  countryId?: string | null
  divisionId?: string | null
  divisionText?: string | null
  oneLine?: string | null
  isDefault?: boolean
}

export type PartnerRecord = {
  id: string
  kind: string
  name: string
  parentId?: string | null
  vat?: string | null
  ref?: string | null
  email?: string | null
  phone?: string | null
  lang?: string | null
  active: boolean
  addresses: AddressRow[]
}

export type Division = { id: string; officialName: string }
type Choice = { value: string; label: string }

/** What the `partner_backend:address.form` joint hands the island placed in it. */
export type AddressFormProps = {
  lang: 'vi' | 'en'
  action: string
  address: Partial<AddressRow>
  countries: Choice[]
  provinces: Division[]
  provinceId?: string | null
  divisions: Division[]
  uses: Choice[]
  labels: Record<string, string>
  submitLabel: string
  defaultCountry?: string
}

/** An island another module placed on the page, for this viewer. */
export type PlacedIsland = { id: string; island: string }

/** What this viewer may do here; a command they may not run is not drawn. */
export type PartnerPermissions = {
  save: boolean
  grant: boolean
  revoke: boolean
  archive: boolean
  address: boolean
  terms: boolean
}

/** Everything the partner page shows, read in one answer by context.ts. */
export type PartnerPageData = {
  record: PartnerRecord
  /** The id a new partner is saved under, so a retry after a lost answer saves the same one. */
  draftId: string
  lang: 'vi' | 'en'
  roles: PartnerRole[]
  permissions: PartnerPermissions
  parentPicker: RelationSelectConfig
  /** Null when the viewer may not read the company's terms. */
  terms: { id: string; creditLimit: string; creditLimitText: string; note: string } | null
  addresses: {
    /** The island filled into the `address.form` joint. */
    form: string | null
    /** Its props for each address, and for a new one under an empty key. */
    props: Record<string, AddressFormProps>
  }
  /** Header actions other modules add, as the markup their joint renders. */
  actions: string[]
  header?: PlacedIsland[]
  salesProfile: PlacedIsland[]
  collaboration: PlacedIsland[]
}
