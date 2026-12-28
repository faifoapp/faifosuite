import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { tagContext } from './context.ts'
import { TAG_PATH } from './paths.ts'
import { tagRead } from './read.ts'
import { tagsPageView } from './shell.tsx'

const tagList =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('sale.listTags', url, req))) return text('Forbidden', { status: 403 })
    const create = await ctx.allows('sale.saveTag', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'sale_backend.tag.title',
      view: tagsPageView,
      prepare: () => ({ href: url.href, create }),
    })
  }

export const tagRoutes = {
  [TAG_PATH]: tagList,
  [`${TAG_PATH}/read`]: tagRead,
  [`${TAG_PATH}/{id}/context`]: tagContext,
}
