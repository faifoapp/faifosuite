export type CatalogRow = {
  countryCode: string
  version: string
  recommended: boolean
  installed: boolean
  /** The catalogue's own word for its state, which the search bar also finds; null before an install. */
  status: string | null
  recordCount: number | null
  codeSystem: string | null
}

export type CatalogListRow = CatalogRow & { title: string; href: string; installAction: string }

export type DivisionRow = { id: string; code: string; officialName: string; kind: string; href: string }
