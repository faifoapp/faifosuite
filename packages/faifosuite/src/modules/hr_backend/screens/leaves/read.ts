import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { optionalRead } from '../../../backend/optional-read.ts'
import { rowListAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import type { RowListAnswer, RowListSearchOptions } from '../../../backend/row-list-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { leaveListSearch } from '../../search.ts'
import { langOf, recordWords, type Req } from '../shared/request.ts'
import { hrGroupLabel, hrSearchFunctions } from '../shared/search.ts'
import { leaveRow } from './components/columns.ts'
import { LEAVE_BAR } from './list.ts'
import { LEAVES_PATH } from './paths.ts'
import type { LeaveModalData, LeaveRecord } from './types.ts'

const READ = 'hr.leave.manageList'

export const leaveBar = (_: Translator): RowListSearchOptions => ({
  name: LEAVE_BAR,
  bodyId: 'hr-leave-list',
  functions: hrSearchFunctions,
  labels: { searchPlaceholder: _('hr_backend.search.leaves') },
})

/** Every request the viewer may manage, with the employee by code and name. */
const leaveRecords = async (ctx: ServeContext, url: URL, req: Req): Promise<LeaveRecord[]> => {
  const [requests, employees] = await Promise.all([
    ctx.call(READ, {}, url, req) as Promise<AnyRow[]>,
    optionalRead<AnyRow[]>(ctx, 'hr.employee.manageList', { includeArchived: true }, url, req, []),
  ])
  const names = new Map(
    employees.map((row) => [
      String(row.id),
      row.name ? `${String(row.code)} · ${String(row.name)}` : String(row.code ?? row.id),
    ]),
  )
  return requests.map((row) => ({
    id: String(row.id),
    employee: names.get(String(row.employeeId)) ?? String(row.employeeId),
    leaveType: String(row.leaveTypeId),
    dateFrom: String(row.dateFrom),
    dateTo: String(row.dateTo),
    requestedDays: String(row.requestedDays),
    reason: row.reason == null ? '' : String(row.reason),
    state: String(row.state),
  }))
}

/** One page of leave requests for whoever may manage them. */
export const readLeaves = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  href: unknown,
): Promise<RowListAnswer | null | undefined> => {
  if (!(await ctx.allows(READ, url, req))) return null
  const target = rowListTarget(url, href, LEAVES_PATH)
  if (!target) return undefined
  const locale = ctx.localeOf(url, req)
  const _ = ctx.translate(locale)
  return rowListAnswer(ctx, url, req, {
    spec: leaveListSearch,
    rows: await leaveRecords(ctx, url, req),
    target,
    view: leaveRow(locale),
    search: leaveBar(_),
    groupLabel: hrGroupLabel(_),
  })
}

/** The leave dialog's one read. */
export const leaveContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(READ, url, req))) return text('Forbidden', { status: 403 })
    const record = (await leaveRecords(ctx, url, req)).find((row) => row.id === params.id)
    if (!record) return text('Not found', { status: 404 })
    const lang = langOf(ctx, url, req)
    const data: LeaveModalData = {
      lang,
      record,
      permissions: {
        decide: record.state === 'requested' && (await ctx.allows('hr.leave.manageDecision', url, req)),
      },
    }
    return json({ data, messages: await recordWords(ctx, req, lang) })
  }
