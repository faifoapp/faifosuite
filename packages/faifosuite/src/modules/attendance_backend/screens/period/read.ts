import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { RecordContextEnvelope } from '../../../../ui/client/record-runtime.tsx'
import { formatDateTime } from '../../../../ui/date-format.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { langOf, recordWords, type Req } from '../../../hr_backend/screens/shared/request.ts'
import { isMonth, periodExportPath } from './paths.ts'
import type { PeriodData } from './types.ts'
import { inScope } from '../../../../ui/scope.ts'

export const REPORT = 'attendance.period.report'

/**
 * Employees by code and name. The report names them by id only, so the name comes from whichever
 * employee read this viewer already holds; someone holding neither reads the id.
 */
const employeeNames = async (ctx: ServeContext, url: URL, req: Req): Promise<Map<string, string>> => {
  const read = (fn: string, input: Record<string, unknown>) =>
    optionalRead<AnyRow[]>(ctx, fn, input, url, req, [])
  const [active, all] = await Promise.all([
    read('attendance.credential.manageOptions', {}),
    read('hr.employee.manageList', { includeArchived: true }),
  ])
  return new Map(
    [...active, ...all].map((row) => [
      String(row.id),
      row.name ? `${String(row.code)} · ${String(row.name)}` : String(row.code ?? row.id),
    ]),
  )
}

/**
 * One month's sheet, computed by the report itself; without a month, the current one of the
 * attendance policy. Null when the month is not one.
 */
export const readPeriod = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  month?: string,
): Promise<RecordContextEnvelope<PeriodData> | null> => {
  const period = (await ctx.call(REPORT, month ? { month } : {}, url, req)) as AnyRow | null
  if (!period) return null
  const lang = langOf(ctx, url, req)
  const locked = period.state === 'locked'
  const [names, words, close, reopen, download] = await Promise.all([
    employeeNames(ctx, url, req),
    recordWords(ctx, req, lang, ['attendance_backend.', 'attendance.error.']),
    ctx.allows('attendance.period.manageClose', url, req),
    ctx.allows('attendance.period.manageReopen', url, req),
    ctx.allows('attendance.period.export', url, req),
  ])
  const shown = String(period.month)
  const day = (value: unknown) =>
    formatDateTime(lang, String(value), {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      timeZone: 'UTC',
    })
  const data: PeriodData = {
    lang,
    month: shown,
    monthLabel: `${shown.slice(5)}/${shown.slice(0, 4)}`,
    timezone: String(period.timezone),
    state: String(period.state),
    version: Number(period.version),
    entries: ((period.entries as AnyRow[] | null) ?? [])
      .map((entry) => ({ entry, employee: names.get(String(entry.employeeId)) ?? String(entry.employeeId) }))
      .sort(
        (left, right) =>
          String(left.entry.localDate).localeCompare(String(right.entry.localDate)) ||
          left.employee.localeCompare(right.employee, lang),
      )
      .map(({ entry, employee }) => ({
        id: String(entry.id),
        employee,
        date: day(entry.localDate),
        planned: Number(entry.plannedMinutes),
        worked: Number(entry.workedMinutes),
        overtime: Number(entry.approvedOvertimeMinutes),
        exception: entry.exception == null ? null : String(entry.exception),
      })),
    exportHref: download ? inScope(url, periodExportPath(shown)) : null,
    permissions: { close: close && !locked, reopen: reopen && locked },
  }
  return {
    data,
    // Here the only value a command can refuse as invalid is the version it was shown.
    messages: { ...words, 'attendance.error.invalid': words['attendance_backend.period.changed']! },
  }
}

/** The month panel's own read, after a command or a refusal. */
export const periodContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(REPORT, url, req))) return text('Forbidden', { status: 403 })
    const envelope = isMonth(params.month!) ? await readPeriod(ctx, url, req, params.month) : null
    return envelope ? json(envelope) : text('Not found', { status: 404 })
  }
