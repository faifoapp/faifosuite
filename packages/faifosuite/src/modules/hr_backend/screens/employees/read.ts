import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { rowListAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import type { RowListAnswer, RowListSearchOptions } from '../../../backend/row-list-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { employeeListSearch } from '../../search.ts'
import { hrGroupLabel, hrSearchFunctions } from '../shared/search.ts'
import { branchChoices, type Req } from '../shared/request.ts'
import { employeeRow } from './components/columns.ts'
import { EMPLOYEE_BAR } from './list.ts'
import { EMPLOYEES_PATH } from './paths.ts'

export const employeeBar = (_: Translator): RowListSearchOptions => ({
  name: EMPLOYEE_BAR,
  bodyId: 'hr-employee-list',
  functions: hrSearchFunctions,
  labels: { searchPlaceholder: _('hr_backend.search.employees') },
})

/** One page of employees for whoever may manage them. */
export const readEmployees = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  href: unknown,
): Promise<RowListAnswer | null | undefined> => {
  if (!(await ctx.allows('hr.employee.manageList', url, req))) return null
  const target = rowListTarget(url, href, EMPLOYEES_PATH)
  if (!target) return undefined
  const _ = ctx.translate(ctx.localeOf(url, req))
  const [rows, branches] = await Promise.all([
    ctx.call('hr.employee.manageList', { includeArchived: true }, url, req) as Promise<AnyRow[]>,
    branchChoices(ctx, url, req, _),
  ])
  const names = new Map(branches.map((row) => [row.value, row.label]))
  return rowListAnswer(ctx, url, req, {
    spec: employeeListSearch,
    rows: rows.map((row) => ({
      id: String(row.id),
      code: String(row.code),
      name: String(row.name),
      branch: names.get(String(row.homeBranchId)) ?? String(row.homeBranchId),
      timezone: String(row.timezone),
      active: row.active !== false,
    })),
    target,
    view: employeeRow,
    search: employeeBar(_),
    groupLabel: hrGroupLabel(_),
  })
}
