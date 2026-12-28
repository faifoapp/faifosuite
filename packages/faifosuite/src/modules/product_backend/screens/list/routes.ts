import { json, text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { inLocale } from '../../../backend/screen.ts'
import { refusePost } from '../../route-support.ts'
import { exportProductList } from './export.ts'
import { productCollectionScreen } from './collection.tsx'

// The catalogue list: the page, its CSV export and its bulk archive/delete.
export const listRoutes: Record<string, RouteEntry> = {
  '/admin/product/templates/export': (ctx) => (url, req) => exportProductList(ctx, url, req),
  '/admin/product/templates': (ctx) => (url, req) => productCollectionScreen(ctx, url, req),
  '/admin/product/templates/bulk':
    (ctx: ServeContext): Route =>
    async (url, req) => {
      const denied = refusePost(req)
      if (denied) return denied
      const form = await readForm(req)
      const ids = Object.keys(form)
        .filter((key) => key.startsWith('selected.'))
        .map((key) => key.slice('selected.'.length))
        .filter(Boolean)
      const fallback = inLocale(url, '/admin/product/templates')
      const returnTo = form.returnTo?.startsWith('/admin/product/templates') ? form.returnTo : fallback
      const done = (href: string, changed: boolean) =>
        req.headers.accept === 'application/json' ? json({ href, changed }) : seeOther(href)
      if (!ids.length) return done(returnTo, false)
      if (form.action === 'archive') {
        try {
          const expectedRevisions: Record<string, string> = {}
          for (const id of ids) {
            const current = (await ctx.call('product.getTemplate', { id }, url, req)) as {
              revisionId?: string
            }
            expectedRevisions[id] = current.revisionId ?? 'initial'
          }
          const result = (await ctx.call(
            'product.archiveTemplate',
            { ids, reason: form.reason ?? '', active: false, expectedRevisions, confirmed: true },
            url,
            req,
          )) as { ok?: boolean }
          if (result.ok === false) throw new Error('Archive refused')
          return done(returnTo, true)
        } catch {
          const failed = new URL(returnTo, 'http://ket.local')
          failed.searchParams.set('bulkError', 'archive')
          return done(`${failed.pathname}${failed.search}`, false)
        }
      }
      if (form.action === 'delete') {
        try {
          await ctx.call('product.deleteTemplates', { ids }, url, req)
          return done(returnTo, true)
        } catch {
          const failed = new URL(returnTo, 'http://ket.local')
          failed.searchParams.set('bulkError', 'delete')
          return done(`${failed.pathname}${failed.search}`, false)
        }
      }
      return text('Unknown bulk action', { status: 400 })
    },
}
