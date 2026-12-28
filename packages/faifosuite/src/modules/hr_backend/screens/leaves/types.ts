export type LeaveRecord = {
  id: string
  employee: string
  leaveType: string
  dateFrom: string
  dateTo: string
  requestedDays: string
  reason: string
  state: string
}

export type LeaveModalData = {
  lang: 'vi' | 'en'
  record: LeaveRecord
  permissions: { decide: boolean }
}
