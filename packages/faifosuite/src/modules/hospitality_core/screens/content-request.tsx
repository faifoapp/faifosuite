import { contentSelection } from './request/content.tsx'
import { seeOther } from '../../backend/forms.ts'
import { text } from '@faifoapp/ketjs'
import { hospitalityScopedHref } from './scoped-href.ts'
import type { Route, ServeContext, RouteEntry } from '@faifoapp/ketjs'

/** The property workbench owns content editing; preserve old saved links. */
export const hospitalityRequestContent: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const selection = await contentSelection(ctx, url, req)
    if (!selection.propertyId) return seeOther(hospitalityScopedHref(url, '/admin/hospitality/properties'))
    const next = new URL(
      hospitalityScopedHref(url, `/admin/hospitality/properties/${encodeURIComponent(selection.propertyId)}`),
      url,
    )
    next.searchParams.set('section', 'content')
    if (selection.roomTypeId) next.searchParams.set('photos', selection.roomTypeId)
    for (const key of ['status', 'returnTo'])
      if (url.searchParams.has(key)) next.searchParams.set(key, url.searchParams.get(key)!)
    return seeOther(next.pathname + next.search)
  }
