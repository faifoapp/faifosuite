export type PeriodEntry = {
  id: string
  employee: string
  date: string
  /** Minutes, as the period stores them. */
  planned: number
  worked: number
  overtime: number
  exception: string | null
}

export type PeriodData = {
  lang: 'vi' | 'en'
  month: string
  monthLabel: string
  timezone: string
  state: string
  version: number
  entries: PeriodEntry[]
  exportHref: string | null
  permissions: { close: boolean; reopen: boolean }
}
