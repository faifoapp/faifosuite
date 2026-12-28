// The employee dialog's one read: the record (or the defaults of a new one), its choices and what
// the viewer may do.
import { randomUUID } from 'node:crypto'
import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { branchChoices, langOf, recordWords } from '../shared/request.ts'
import type { EmployeeModalData } from './types.ts'

const TIMEZONES = ['Asia/Ho_Chi_Minh', 'UTC']
const str = (value: unknown): string => (value == null ? '' : String(value))

export const employeeContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const creating = params.id === 'new'
    const edit = await ctx.allows(creating ? 'hr.employee.create' : 'hr.employee.save', url, req)
    if (!(await ctx.allows('hr.employee.manageList', url, req)) || (creating && !edit))
      return text('Forbidden', { status: 403 })
    const lang = langOf(ctx, url, req)
    const _ = ctx.translate(lang)
    const current = creating
      ? undefined
      : ((await ctx.call('hr.employee.manageList', { includeArchived: true }, url, req)) as AnyRow[]).find(
          (row) => String(row.id) === params.id,
        )
    if (!creating && !current) return text('Not found', { status: 404 })
    const [branches, users] = await Promise.all([
      branchChoices(ctx, url, req, _),
      optionalRead<AnyRow[] | null>(ctx, 'user.listUsers', {}, url, req, null),
    ])
    const homeBranchId = str(current?.homeBranchId) || (branches.length === 1 ? branches[0]!.value : '')
    const timezone = str(current?.timezone) || TIMEZONES[0]!
    const userId = str(current?.userId)
    const accounts = users?.map((row) => ({
      value: str(row.id),
      label: row.login ? `${str(row.name)} · ${str(row.login)}` : str(row.name),
    }))
    const data: EmployeeModalData = {
      lang,
      record: {
        id: current ? str(current.id) : randomUUID(),
        code: str(current?.code),
        name: str(current?.name),
        partnerId: str(current?.partnerId),
        userId,
        departmentId: str(current?.departmentId) || null,
        jobId: str(current?.jobId) || null,
        homeBranchId,
        timezone,
        startDate: str(current?.startDate),
        endDate: str(current?.endDate),
        active: current?.active !== false,
      },
      choices: {
        // What the record holds stays choosable after it left the viewer's scope or the short list.
        branches:
          homeBranchId && !branches.some((row) => row.value === homeBranchId)
            ? [{ value: homeBranchId, label: homeBranchId }, ...branches]
            : branches,
        timezones: TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES],
        users: accounts
          ? userId && !accounts.some((row) => row.value === userId)
            ? [{ value: userId, label: userId }, ...accounts]
            : accounts
          : null,
      },
      permissions: { edit },
    }
    return json({ data, messages: await recordWords(ctx, req, lang) })
  }
