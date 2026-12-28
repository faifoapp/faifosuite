export type WorkRow = { id: string; date: string; start: string; stop: string }

export type MyWorkData = {
  lang: 'vi' | 'en'
  profile: { name: string; branch: string; timezone: string } | null
  clock: { on: boolean; since: string | null; branch: string | null }
  shifts: WorkRow[]
  sessions: (WorkRow & { state: string })[]
  leaves: { id: string; leaveType: string; dates: string; days: string; state: string }[]
  permissions: { punch: boolean; leave: boolean }
}
