import {
  cspNonce,
  fragment,
  isNavigationRequest,
  NAVIGATION_HEADER,
  NAVIGATION_TYPE,
  NAVIGATION_VERSION,
  page,
  withHeaders,
} from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { html, type TemplateResult } from '@faifoapp/ketjs-view'
import { applicationIcon, brandAssets } from './brand.ts'

/**
 * Restore an explicit reader preference before the theme stylesheets can paint.
 *
 * Doing this in the hydrated island is too late for a full navigation: the new
 * document paints in the system theme, then changes colour when the client
 * module arrives. The script is fixed framework-owned text with no interpolated
 * input, and storage access is guarded for browsers that disable it. It carries the
 * response's CSP nonce: the default policy trusts nonces alone, so without it the
 * browser refused the script and the reader's theme was never restored early.
 */
const prepaintTheme = (req: Parameters<Route>[1]) =>
  html`<script nonce=${cspNonce(req) ?? ''}>(()=>{try{const theme=localStorage.getItem('ket.backend.theme');if(theme==='light'||theme==='dark')document.documentElement.dataset.theme=theme}catch{}})()</script>`

/**
 * The document's island runtime: every `backend:runtime` fill, such as the record
 * modals that open from a `?record=` link on any screen.
 *
 * Fragment navigation never replaces it, so whichever screen loads the document
 * decides whether it exists. It used to come from each screen's frame, and a module
 * that assembled its own frame left it out: after opening that screen first, every
 * record link elsewhere changed the URL and opened nothing until a reload. Placing it
 * with the document gives every full load exactly one runtime. It sits in its own
 * design-system scope beside the shell, because its dialogs open in the top layer.
 *
 * It also names the fragment protocol for client code such as in-place forms. The shell
 * itself renders in the browser too, where the server's constants cannot be imported.
 */
const documentRuntime = async (ctx: ServeContext, req: Parameters<Route>[1], url?: URL) => (
  <div
    data-faifo-design
    data-presentation="grouped"
    data-density="compact"
    data-ui="document-runtime"
    data-ket-navigation-header={NAVIGATION_HEADER}
    data-ket-navigation-version={NAVIGATION_VERSION}
  >
    {
      await ctx.joint(
        url ?? new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`),
        req,
        'backend:runtime',
      )
    }
  </div>
)

export const backendPage = async (
  ctx: ServeContext,
  req: Parameters<Route>[1],
  options: { lang: string; title: string; body: TemplateResult; status?: number; url?: URL },
) => {
  if (isNavigationRequest(req))
    return withHeaders(fragment(options.body, { status: options.status, type: NAVIGATION_TYPE }), {
      vary: 'X-Ket-Navigation',
    })
  return withHeaders(
    page({
      body: ctx.document({
        lang: options.lang,
        title: options.title,
        head: html`${applicationIcon(brandAssets(ctx))}${prepaintTheme(req)}${await ctx.styles(req)}`,
        body: html`${options.body}${await documentRuntime(ctx, req, options.url)}`,
      }),
      status: options.status,
    }),
    { vary: 'X-Ket-Navigation' },
  )
}
