import { text } from '@faifoapp/ketjs'
import type { ServeContext } from '@faifoapp/ketjs'
import { resultErrors } from '../../backend/screen.ts'
import type { Req } from '../../backend/screen.ts'

/** Both lists share one set of functions; see `../search-functions.ts`. */
export const oauthSearchFunctions = {
  apply: 'oauth_backend.applySearchFilter',
  saveFavorite: 'oauth_backend.saveSearchFavorite',
  deleteFavorite: 'oauth_backend.deleteSearchFavorite',
  setDefaultFavorite: 'oauth_backend.setDefaultSearchFavorite',
}

export const langOf = (ctx: ServeContext, url: URL, req: Req): 'vi' | 'en' =>
  ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'

/** What a form posted straight to its address reads when the change was refused. */
export const refused = (ctx: ServeContext, url: URL, req: Req, result: unknown) =>
  text(resultErrors(result, ctx.translate(ctx.localeOf(url, req)), 'oauth.error.required').join('\n'), {
    status: 422,
  })
