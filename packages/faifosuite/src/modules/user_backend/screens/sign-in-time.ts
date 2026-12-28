import { formatDateTime } from '../../../ui/date-format.ts'

// Date before time, as the record modal writes it: "28/09/2026 08:42".
export const signInTime = (locale: string, value: string): string => {
  const at = new Date(value)
  return `${formatDateTime(locale, at, { day: '2-digit', month: '2-digit', year: 'numeric' })} ${formatDateTime(locale, at, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`
}
