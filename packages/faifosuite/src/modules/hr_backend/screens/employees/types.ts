import type { Choice } from '../shared/request.ts'

export type EmployeeRecord = {
  id: string
  code: string
  name: string
  partnerId: string
  userId: string
  departmentId: string | null
  jobId: string | null
  homeBranchId: string
  timezone: string
  startDate: string
  endDate: string
  active: boolean
}

export type EmployeeModalData = {
  lang: 'vi' | 'en'
  record: EmployeeRecord
  /** `users` is null when the viewer may not list accounts: the link is then typed as an id. */
  choices: { branches: Choice[]; timezones: string[]; users: Choice[] | null }
  permissions: { edit: boolean }
}
