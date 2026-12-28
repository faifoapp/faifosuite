import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { recordModalCreateHref, recordModalHref } from '../../../../ui/record-islands.tsx'
import { copyScope, inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import { resultErrors } from '../../../backend/screen.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { employeeListSearch } from '../../search.ts'
import { crossSite, type Req } from '../shared/request.ts'
import { employeeContext } from './context.ts'
import { employeeListProps } from './list.ts'
import { EMPLOYEE_KIND, EMPLOYEES_PATH, EMPLOYEES_READ_PATH, employeeContextPath } from './paths.ts'
import { employeeBar, readEmployees } from './read.ts'
import { employeesPageView } from './shell.tsx'

const READ = 'hr.employee.manageList'

/** Saves a posted form as the list's address always did; the dialog calls the functions itself. */
const saveEmployee = async (ctx: ServeContext, url: URL, req: Req) => {
  if (crossSite(req)) return text('Forbidden', { status: 403 })
  const form = await readForm(req)
  const rows = (await ctx.call(READ, { includeArchived: true }, url, req)) as AnyRow[]
  const command = form.action ?? ''
  const lifecycle = command === 'archive' || command === 'restore'
  const targetId = lifecycle ? String(form.id ?? '') : (url.searchParams.get('edit') ?? '')
  const current = targetId ? rows.find((row) => String(row.id) === targetId) : undefined
  if ((lifecycle || targetId) && !current) return text('not found', { status: 404 })
  const typed = {
    code: form.code ?? '',
    userId: form.userId || null,
    homeBranchId: form.homeBranchId ?? '',
    timezone: form.timezone || 'Asia/Ho_Chi_Minh',
    startDate: form.startDate ?? '',
  }
  const result = current
    ? await ctx.call(
        'hr.employee.save',
        {
          id: current.id,
          partnerId: current.partnerId,
          departmentId: current.departmentId ?? null,
          jobId: current.jobId ?? null,
          ...(lifecycle
            ? {
                code: current.code,
                userId: current.userId ?? null,
                homeBranchId: current.homeBranchId,
                timezone: current.timezone,
                startDate: current.startDate,
                endDate: current.endDate ?? null,
                active: command === 'restore',
              }
            : { ...typed, endDate: form.endDate || null, active: form.active === '1' }),
        },
        url,
        req,
      )
    : await ctx.call(
        'hr.employee.create',
        { id: form.id || crypto.randomUUID(), name: form.name ?? '', ...typed },
        url,
        req,
      )
  if ((result as { ok?: boolean }).ok) return seeOther(inScope(url, EMPLOYEES_PATH))
  const _ = ctx.translate(ctx.localeOf(url, req))
  return text(resultErrors(result, _, 'hr_backend.error.invalid').join('\n'), { status: 422 })
}

const employeesRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (!(await ctx.allows(READ, url, req))) return text('Forbidden', { status: 403 })
    if (req.method === 'POST') return saveEmployee(ctx, url, req)

    // Links saved before the dialog moved to the client: `?create=1` and `?edit=<id>`.
    const edit = url.searchParams.get('edit')
    if (edit || url.searchParams.get('create') === '1') {
      if (edit) {
        const rows = (await ctx.call(READ, { includeArchived: true }, url, req)) as AnyRow[]
        if (!rows.some((row) => String(row.id) === edit)) return text('not found', { status: 404 })
      }
      const list = copyScope(url, new URL(EMPLOYEES_PATH, url))
      return seeOther(
        edit
          ? recordModalHref(list, { kind: EMPLOYEE_KIND, id: edit })
          : recordModalCreateHref(list, { kind: EMPLOYEE_KIND }),
      )
    }

    const create = await ctx.allows('hr.employee.create', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'hr_backend.employees.title',
      active: EMPLOYEES_PATH,
      view: employeesPageView,
      words: ['hr_backend.'],
      prepare: async (_, client) => {
        const target = rowListTarget(url, `${url.pathname}${url.search}`, EMPLOYEES_PATH)!
        const href = `${target.pathname}${target.search}`
        const createHref = create ? recordModalCreateHref(target, { kind: EMPLOYEE_KIND }) : null
        const list = employeeListProps(_, {
          href,
          read: inScope(url, EMPLOYEES_READ_PATH),
          controls: {
            kind: 'bar',
            config: await rowListBar(ctx, url, req, employeeListSearch, target, employeeBar(_)),
          },
          createHref,
        })
        const initial = client ? await readEmployees(ctx, url, req, href) : null
        return { list: initial ? { ...list, initial } : list, createHref }
      },
    })
  }

export const employeeRoutes: Record<string, RouteEntry> = {
  [EMPLOYEES_PATH]: employeesRoute,
  [EMPLOYEES_READ_PATH]: rowListReadRoute(readEmployees),
  [employeeContextPath('{id}')]: employeeContext,
}
