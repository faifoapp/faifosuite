export const PERIOD_PATH = '/admin/attendance'
export const PERIOD_KIND = 'attendance.period'
export const periodContextPath = (month: string): string => `/admin/attendance/periods/${month}/context`
export const periodExportPath = (month: string): string => `/admin/attendance/export/${month}`

export const isMonth = (value: string): boolean => /^\d{4}-(?:0[1-9]|1[0-2])$/u.test(value)
