import { text, withHeaders } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../client-page.ts'
import { readSearch } from './read.ts'
import { searchPageView } from './shell.tsx'

export const globalSearch =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (!(await ctx.requestIdentityOf(url, req)))
      return withHeaders(text('', { status: 303 }), { location: '/login' })
    return adminClientPage(ctx, url, req, {
      title: 'backend.globalSearch.label',
      view: searchPageView,
      words: [],
      prepare: () => readSearch(ctx, url, req),
    })
  }
