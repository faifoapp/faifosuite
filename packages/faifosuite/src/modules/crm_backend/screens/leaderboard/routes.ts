// `/admin/crm/leaderboard`: the list on GET, its recalculation on a same-origin POST.
import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { RouteEntry, Translator } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { seeOther } from '../../../backend/forms.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { crossSite } from '../../import/command.ts'
import { LEADERBOARD_PATH, linkFrom } from '../../import/model.ts'
import { langOf, listProps } from '../../list/read.ts'
import { leaderboardScreen } from './page.tsx'
import { leaderboardList } from './read.ts'

const errorsOf = (result: AnyRow, _: Translator) =>
  ((result.errors as AnyRow[] | undefined) ?? []).map((error) => {
    const code = String(error.code ?? '')
    return code && _.resolves(code)
      ? _(code, error.params as Record<string, unknown>)
      : String(error.message ?? code)
  })

export const leaderboardRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method === 'POST' && crossSite(req)) return text('Forbidden', { status: 403 })
  if (!['GET', 'POST'].includes(req.method ?? '')) return text('GET or POST', { status: 405 })
  if (!(await ctx.allows('crm.gamification.list', url, req))) return text('Forbidden', { status: 403 })
  const mayRefresh = await ctx.allows('crm.gamification.refresh', url, req)
  let errors: string[] = []
  if (req.method === 'POST') {
    if (!mayRefresh) return text('Forbidden', { status: 403 })
    const result = (await ctx.call(
      'crm.gamification.refresh',
      { idempotencyKey: randomUUID() },
      url,
      req,
    )) as AnyRow
    if (result.ok) return seeOther(linkFrom(url.href, LEADERBOARD_PATH))
    errors = errorsOf(result, ctx.translate(ctx.localeOf(url, req)))
  }
  return adminClientPage(ctx, url, req, {
    title: 'crm_backend.leaderboard.title',
    words: ['crm_backend.leaderboard.', 'crm_backend.field.assignee', 'crm.terminal.'],
    ...(errors.length ? { status: 422 } : {}),
    view: leaderboardScreen,
    prepare: async () => ({
      lang: langOf(ctx, url, req),
      list: await listProps(ctx, url, req, leaderboardList),
      refresh: mayRefresh ? linkFrom(url.href, LEADERBOARD_PATH) : null,
      errors,
    }),
  })
}
