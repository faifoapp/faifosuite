export type RosterShift = { id: string; employee: string; date: string; start: string; stop: string }

export type RosterData = {
  lang: 'vi' | 'en'
  branchId: string
  weekStart: string
  weekLabel: string
  /** Null until the week is generated. */
  roster: { id: string; state: string; version: number } | null
  shifts: RosterShift[]
  permissions: { generate: boolean; publish: boolean; reopen: boolean }
}
