import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { singleScopeFields, inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { resultErrors, timezoneOf } from '../../../backend/screen.ts'
import { branchChoices, crossSite, type Req } from '../shared/request.ts'
import { ROSTER_PATH, rosterContextPath } from './paths.ts'
import { rosterContext } from './read.ts'
import { rosterPageView } from './shell.tsx'
import { mondayOf, todayIn } from './week.ts'

const weekPath = (url: URL, branchId: string, week: string): string => {
  const target = new URL(inScope(url, ROSTER_PATH), url)
  // `branch` in an older address was this page's choice; as a scope it would hide the other branches.
  target.searchParams.delete('branch')
  if (branchId) target.searchParams.set('branchId', branchId)
  if (week) target.searchParams.set('week', week)
  return `${target.pathname}${target.search}`
}

/** A posted command still answers at the page's address; the panel calls the functions itself. */
const runCommand = async (ctx: ServeContext, url: URL, req: Req) => {
  const form = await readForm(req)
  const _ = ctx.translate(ctx.localeOf(url, req))
  const query = url.searchParams
  const branchId = form.branchId || query.get('branchId') || query.get('branch') || ''
  const weekStart = form.weekStart || query.get('week') || ''
  const id = query.get('id')
  const result =
    form.action === 'publish'
      ? await ctx.call('hr.roster.managePublish', { id, version: Number(query.get('version')) }, url, req)
      : form.action === 'reopen'
        ? await ctx.call(
            'hr.roster.manageReopen',
            { id, reason: _('hr_backend.roster.reopenReason') },
            url,
            req,
          )
        : await ctx.call('hr.roster.generate', { branchId, weekStart }, url, req)
  return (result as { ok?: boolean }).ok
    ? seeOther(weekPath(url, branchId, weekStart))
    : text(resultErrors(result, _, 'hr_backend.error.invalid').join('\n'), { status: 422 })
}

const rosterRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (!(await ctx.allows('hr.roster.manageList', url, req))) return text('Forbidden', { status: 403 })
    if (req.method === 'POST')
      return crossSite(req) ? text('Forbidden', { status: 403 }) : runCommand(ctx, url, req)

    const query = url.searchParams
    // A saved `?branch=<id>&week=<Monday>` link names the same week under the current parameters.
    if (query.get('branch') && query.get('week') && !query.has('branchId'))
      return seeOther(weekPath(url, query.get('branch')!, query.get('week')!))
    return adminClientPage(ctx, url, req, {
      title: 'hr_backend.roster.title',
      active: ROSTER_PATH,
      view: rosterPageView,
      words: ['hr_backend.'],
      prepare: async (_) => {
        const branches = await branchChoices(ctx, url, req, _)
        const asked = query.get('branchId') ?? ''
        const branchId = branches.some((row) => row.value === asked)
          ? asked
          : !asked && branches.length === 1
            ? branches[0]!.value
            : ''
        const weekStart =
          mondayOf(query.get('week') ?? '') ?? mondayOf(todayIn(await timezoneOf(ctx, url, req)))!
        return {
          picker: { branches, branchId, weekStart, scope: singleScopeFields(url) },
          panel: branchId
            ? {
                id: `${branchId}:${weekStart}`,
                title: _('hr_backend.roster.title'),
                loadingLabel: _('hr_backend.roster.loading'),
              }
            : null,
        }
      },
    })
  }

export const rosterRoutes: Record<string, RouteEntry> = {
  [ROSTER_PATH]: rosterRoute,
  [rosterContextPath('{id}')]: rosterContext,
}
