import { json } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'

/** The answer to a command its reader may not make: the page shows this message as it comes. */
export const forbiddenCommand = (ctx: ServeContext, url: URL, req: Parameters<Route>[1]) => {
  const _ = ctx.translate(ctx.localeOf(url, req))
  return json({ ok: false, message: _('manufacturing_backend.error.forbidden') }, { status: 403 })
}
