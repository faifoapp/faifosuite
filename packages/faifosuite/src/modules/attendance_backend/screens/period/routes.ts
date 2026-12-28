import { text, withHeaders } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { singleScopeFields, inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { resultErrors } from '../../../backend/screen.ts'
import { crossSite, type Req } from '../../../hr_backend/screens/shared/request.ts'
import { isMonth, PERIOD_PATH, periodContextPath, periodExportPath } from './paths.ts'
import { periodContext, readPeriod, REPORT } from './read.ts'
import { periodPageView } from './shell.tsx'

const monthPath = (url: URL, month: string): string =>
  inScope(url, month ? `${PERIOD_PATH}?month=${encodeURIComponent(month)}` : PERIOD_PATH)

/** A posted command still answers at the page's address; the panel calls the functions itself. */
const runCommand = async (ctx: ServeContext, url: URL, req: Req) => {
  const form = await readForm(req)
  const _ = ctx.translate(ctx.localeOf(url, req))
  const month = form.month || url.searchParams.get('month') || ''
  if (!form.action) return seeOther(monthPath(url, month))
  if (form.action !== 'close' && form.action !== 'reopen') return text('invalid action', { status: 400 })
  const version = form.expectedVersion ?? ''
  const input = { month, ...(/^\d+$/u.test(version) ? { expectedVersion: Number(version) } : {}) }
  const result =
    form.action === 'close'
      ? await ctx.call('attendance.period.manageClose', input, url, req)
      : await ctx.call(
          'attendance.period.manageReopen',
          { ...input, reason: form.reason || _('attendance_backend.period.reopenReason') },
          url,
          req,
        )
  return (result as { ok?: boolean }).ok
    ? seeOther(monthPath(url, month))
    : text(resultErrors(result, _, 'attendance_backend.result.failed').join('\n'), { status: 422 })
}

const periodRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (!(await ctx.allows(REPORT, url, req))) return text('Forbidden', { status: 403 })
    if (req.method === 'POST')
      return crossSite(req) ? text('Forbidden', { status: 403 }) : runCommand(ctx, url, req)
    return adminClientPage(ctx, url, req, {
      title: 'attendance_backend.admin.title',
      active: PERIOD_PATH,
      view: periodPageView,
      words: ['attendance_backend.'],
      prepare: async (_) => {
        const asked = url.searchParams.get('month') ?? ''
        const scope = singleScopeFields(url)
        // The report opens the period it shows, so the page reads it once and hands it to the panel.
        const envelope = !asked || isMonth(asked) ? await readPeriod(ctx, url, req, asked) : null
        if (!envelope) return { month: asked, error: _('attendance.error.periodMonth'), scope, panel: null }
        return {
          month: envelope.data.month,
          error: null,
          scope,
          panel: {
            id: envelope.data.month,
            title: _('attendance_backend.admin.title'),
            loadingLabel: _('attendance_backend.period.loading'),
            envelope,
          },
        }
      },
    })
  }

const exportRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const result = (await ctx.call('attendance.period.export', { month: params.month }, url, req)) as {
      filename?: string
      csv?: string
    } | null
    if (!result) return text('not found', { status: 404 })
    return withHeaders(text(result.csv ?? ''), {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${result.filename}"`,
    })
  }

export const periodRoutes: Record<string, RouteEntry> = {
  [PERIOD_PATH]: periodRoute,
  [periodContextPath('{month}')]: periodContext,
  [periodExportPath('{month}')]: exportRoute,
}
