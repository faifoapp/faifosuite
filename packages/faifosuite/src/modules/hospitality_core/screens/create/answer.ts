import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { seeOther } from '../../../backend/forms.ts'
import { hospitalityClientPage } from '../hospitality-admin-page.tsx'
import { hospitalityCatalogueCreateBack, hospitalityScopedHref } from '../scoped-href.ts'
import { createPageView, type CreatePage } from './page.tsx'

type Req = Parameters<Route>[1]

/** Where the form posts and where leaving it goes: the list the reader came from, as they left it. */
export const createLinks = (current: URL, locale: string, path: string, propertyId?: string) => {
  const url = new URL(current)
  url.searchParams.set('lang', locale)
  const back = hospitalityCatalogueCreateBack(
    url,
    propertyId === undefined ? path : `${path}?property=${encodeURIComponent(propertyId)}`,
  )
  const query = new URLSearchParams({
    lang: locale,
    ...(propertyId ? { property: propertyId } : {}),
    returnTo: back,
  })
  const action = hospitalityScopedHref(current, `${path}/new?${query.toString()}`)
  return { back, action }
}

export const createRefusal = (_: Translator, errors: readonly string[]): CreatePage['refused'] =>
  errors.length ? { title: _('hospitality_core.feedback.invalid'), message: errors.join(' ') } : undefined

/** Draw a create page, for a visit or for a refused submit. */
export const answerCreatePage = (
  ctx: ServeContext,
  url: URL,
  req: Req,
  title: string,
  prepare: (_: Translator) => CreatePage | Promise<CreatePage>,
) => hospitalityClientPage(ctx, url, req, { title, view: createPageView, prepare })

/** Open the new record. Its way back is the list it was created from, on its own row. */
export const openCreated = (url: URL, locale: string, path: string, id: string) => {
  const back = new URL(hospitalityCatalogueCreateBack(url, path), url)
  back.hash = `row=${encodeURIComponent(id)}`
  const query = new URLSearchParams({
    status: 'created',
    lang: locale,
    returnTo: back.pathname + back.search + back.hash,
  })
  return seeOther(hospitalityScopedHref(url, `${path}/${encodeURIComponent(id)}?${query.toString()}`))
}
