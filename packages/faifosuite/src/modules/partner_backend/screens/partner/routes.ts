import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { adminClientPage } from '../../../backend/client-page.ts'
import { seeOther } from '../../../backend/forms.ts'
import { adminPage } from '../../../backend/screen.ts'
import type { AnyRow, Req } from '../../../backend/screen.ts'
import { modalWorkspace } from '../../../../ui/index.ts'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { inScope } from '../../../../ui/scope.ts'
import { GET_FN, LIST_PATH, PARTNER_WORDS, SAVE_FN, partnerPath } from '../../paths.ts'
import { partnerScreen } from './shell.tsx'

/** Where the page leads back to: the list address the page was opened from, else the list in this scope. */
export const partnerBack = (url: URL): string => {
  const target = url.searchParams.get('returnTo')
  if (target) {
    try {
      const back = new URL(target, url)
      if (back.origin === url.origin && back.pathname === LIST_PATH)
        return `${back.pathname}${back.search}${back.hash}`
    } catch {
      // Not an address: fall through to the list.
    }
  }
  return inScope(url, LIST_PATH)
}

const pageProps = (_: Translator, url: URL, id: string, title: string): RecordPageIslandProps => ({
  id,
  title,
  loading: _('backend.relation.loading'),
  back: partnerBack(url),
  width: 'wide',
  // The way back to the list, with its search; without the row's anchor, so it opens in the client.
  trail: [{ label: _('partner_backend.action.back'), href: partnerBack(url).split('#')[0]! }],
})

const read = (ctx: ServeContext, url: URL, req: Req, id: string) =>
  ctx.call(GET_FN, { id }, url, req) as Promise<AnyRow | null>

const notFound = (ctx: ServeContext, url: URL, req: Req) =>
  text(ctx.translate(ctx.localeOf(url, req))('partner_backend.error.notFound'), { status: 404 })

/** A partner's page and, as `new`, the page that creates one. */
export const partnerRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const id = params.id!
    const creating = id === 'new'
    if (!(await ctx.allows(creating ? SAVE_FN : GET_FN, url, req))) return text('Forbidden', { status: 403 })
    const row = creating ? null : await read(ctx, url, req, id)
    if (!creating && !row) return notFound(ctx, url, req)
    return adminClientPage(ctx, url, req, {
      title: row ? String(row.name) : 'partner_backend.create.title',
      translate: creating,
      active: LIST_PATH,
      view: partnerScreen,
      words: PARTNER_WORDS,
      prepare: (_) => pageProps(_, url, id, row ? String(row.name) : _('partner_backend.create.title')),
    })
  }

/** The old edit address, which the page itself replaced. */
export const partnerEditRoute =
  (_ctx: ServeContext): Route =>
  async (url, req, params) =>
    req.method === 'GET' ? seeOther(inScope(url, partnerPath(params.id!))) : text('GET', { status: 405 })

/**
 * The partner page behind another module's route modal (`account_partner_backend` opens the
 * accounting terms this way), rendered by the server because the modal is.
 */
export const renderPartnerForm = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  id: string,
  overlay: JSXChild,
) => {
  const row = await read(ctx, url, req, id)
  if (!row) return notFound(ctx, url, req)
  return adminPage(ctx, url, req, {
    title: String(row.name),
    translate: false,
    active: LIST_PATH,
    body: (_, frame) =>
      modalWorkspace(partnerScreen(_, frame, pageProps(_, url, id, String(row.name))), overlay),
  })
}
