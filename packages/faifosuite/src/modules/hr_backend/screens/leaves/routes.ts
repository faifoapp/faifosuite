import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import { resultErrors } from '../../../backend/screen.ts'
import { leaveListSearch } from '../../search.ts'
import { crossSite } from '../shared/request.ts'
import { leaveListProps } from './list.ts'
import { LEAVES_PATH, LEAVES_READ_PATH, leaveContextPath } from './paths.ts'
import { leaveBar, leaveContext, readLeaves } from './read.ts'
import { leavesPageView } from './shell.tsx'
import { inScope } from '../../../../ui/scope.ts'

const leavesRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (req.method === 'POST' && crossSite(req)) return text('Forbidden', { status: 403 })
    if (!(await ctx.allows('hr.leave.manageList', url, req))) return text('Forbidden', { status: 403 })
    if (req.method === 'POST') {
      // A posted decision still answers at the list's address; the dialog calls the function itself.
      const form = await readForm(req)
      const result = await ctx.call(
        'hr.leave.manageDecision',
        { id: url.searchParams.get('id'), decision: form.action },
        url,
        req,
      )
      if ((result as { ok?: boolean }).ok) {
        // Back to the list as it was filtered, without the request that was decided.
        const back = new URL(url)
        back.searchParams.delete('id')
        return seeOther(`${back.pathname}${back.search}`)
      }
      const _ = ctx.translate(ctx.localeOf(url, req))
      return text(resultErrors(result, _, 'hr_backend.error.invalid').join('\n'), { status: 422 })
    }
    return adminClientPage(ctx, url, req, {
      title: 'hr_backend.leaves.title',
      active: LEAVES_PATH,
      view: leavesPageView,
      words: ['hr_backend.'],
      prepare: async (_, client) => {
        const target = rowListTarget(url, `${url.pathname}${url.search}`, LEAVES_PATH)!
        const href = `${target.pathname}${target.search}`
        const list = leaveListProps(_, {
          href,
          read: inScope(url, LEAVES_READ_PATH),
          controls: {
            kind: 'bar',
            config: await rowListBar(ctx, url, req, leaveListSearch, target, leaveBar(_)),
          },
        })
        const initial = client ? await readLeaves(ctx, url, req, href) : null
        return { list: initial ? { ...list, initial } : list }
      },
    })
  }

export const leaveRoutes: Record<string, RouteEntry> = {
  [LEAVES_PATH]: leavesRoute,
  [LEAVES_READ_PATH]: rowListReadRoute(readLeaves),
  [leaveContextPath('{id}')]: leaveContext,
}
