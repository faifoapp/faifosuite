import { formatDateTime } from '../../../../ui/date-format.ts'

/** The hours of a shift or a session where it is worked; an end on a later day names that day. */
export const workHours = (
  lang: 'vi' | 'en',
  work: { startAt: unknown; stopAt: unknown; timeZone: string; localDate?: unknown },
): { date: string; start: string; stop: string } => {
  const { timeZone } = work
  const day = (value: unknown, zone: string) =>
    formatDateTime(lang, String(value), {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      timeZone: zone,
    })
  const time = (value: unknown) =>
    formatDateTime(lang, String(value), { hour: '2-digit', minute: '2-digit', hour12: false, timeZone })
  const date = work.localDate ? day(work.localDate, 'UTC') : day(work.startAt, timeZone)
  const stopDay = work.stopAt ? day(work.stopAt, timeZone) : date
  return {
    date,
    start: time(work.startAt),
    stop: !work.stopAt ? '—' : stopDay === date ? time(work.stopAt) : `${time(work.stopAt)} (${stopDay})`,
  }
}
