import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { resultErrors } from '../../../backend/screen.ts'
import { crossSite, type Req } from '../../../hr_backend/screens/shared/request.ts'
import { MY_WORK_CONTEXT, MY_WORK_ID, MY_WORK_PATH } from './paths.ts'
import { mayReadMyWork, myWorkContext, readMyWork } from './read.ts'
import { myWorkPageView } from './shell.tsx'
import { inScope } from '../../../../ui/scope.ts'

const RESULTS: Record<string, string> = {
  in: 'attendance_backend.punch.in',
  out: 'attendance_backend.punch.out',
  success: 'attendance_backend.result.success',
}

/** A posted form still answers at the page's address; the panel calls the functions itself. */
const runCommand = async (ctx: ServeContext, url: URL, req: Req) => {
  const form = await readForm(req)
  const _ = ctx.translate(ctx.localeOf(url, req))
  const result = (
    form.action === 'leave'
      ? await ctx.call(
          'hr.leave.request',
          {
            leaveTypeId: form.leaveTypeId,
            dateFrom: form.dateFrom,
            dateTo: form.dateTo,
            portion: form.portion,
            reason: form.reason,
          },
          url,
          req,
        )
      : await ctx.call('attendance.punch.self', form.expect ? { expect: form.expect } : {}, url, req)
  ) as { ok?: boolean; kind?: string }
  if (!result.ok)
    return text(resultErrors(result, _, 'attendance_backend.result.failed').join('\n'), { status: 422 })
  const kind = form.action === 'leave' ? 'success' : (result.kind ?? 'success')
  return seeOther(inScope(url, `${MY_WORK_PATH}?result=${encodeURIComponent(kind)}`))
}

const myWorkRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (req.method === 'POST')
      return crossSite(req) ? text('Forbidden', { status: 403 }) : runCommand(ctx, url, req)
    if (!(await mayReadMyWork(ctx, url, req))) return text('Forbidden', { status: 403 })
    // A saved `?leave=1` link opened the request form; the dialog has its own parameter now.
    if (url.searchParams.get('leave') === '1') return seeOther(inScope(url, `${MY_WORK_PATH}?dialog=leave`))
    return adminClientPage(ctx, url, req, {
      title: 'attendance_backend.my.title',
      active: MY_WORK_PATH,
      view: myWorkPageView,
      words: ['attendance_backend.'],
      prepare: async (_) => {
        const result = RESULTS[url.searchParams.get('result') ?? '']
        return {
          result: result ? _(result) : null,
          panel: {
            id: MY_WORK_ID,
            title: _('attendance_backend.my.title'),
            loadingLabel: _('attendance_backend.my.loading'),
            dialog: url.searchParams.get('dialog'),
            envelope: await readMyWork(ctx, url, req),
          },
        }
      },
    })
  }

export const myWorkRoutes: Record<string, RouteEntry> = {
  [MY_WORK_PATH]: myWorkRoute,
  [MY_WORK_CONTEXT]: myWorkContext,
}
