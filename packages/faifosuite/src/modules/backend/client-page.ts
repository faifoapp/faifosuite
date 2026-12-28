import { json, withHeaders, type ServeContext, type Translator } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import {
  CLIENT_PAGE_HEADER,
  CLIENT_PAGE_VERSION,
  type ClientPageFrame,
  type ClientPagePayload,
  type ClientPageView,
} from '../../ui/client-page.ts'
import type { Frame } from '../../ui/layout.tsx'
import { adminPage, frameOf, type Req, type ScreenOptions } from './screen.ts'

/** Icons in `applications` are templates; the client view derives the same props from the menu. */
const clientFrame = ({ applications, chrome, extras, navigation, ...frame }: Frame): ClientPageFrame => ({
  ...frame,
  extras: Object.fromEntries(
    Object.entries(extras ?? {})
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([name, value]) => [name, renderToString(html`${value}`)]),
  ),
})

/** Respond using the route's same guarded inputs for either the document or the client view. */
export async function adminClientPage<Data>(
  ctx: ServeContext,
  url: URL,
  req: Req,
  options: ScreenOptions & {
    /**
     * `client` is true when the answer feeds a client view, which can then carry its first rows. `frame`
     * is the shell's own, for what the page says about its place in the menu.
     */
    prepare: (translate: Translator, client: boolean, frame: Promise<Frame>) => Data | Promise<Data>
    view: ClientPageView<Data>
    /** The document's title when the record names it; the client page takes it from the view. */
    titleOf?: (data: Data) => string | undefined
    /** Message prefixes the view reads besides the shell's own `backend.` words. */
    words?: readonly string[]
  },
) {
  if (req.method !== 'GET' || req.headers[CLIENT_PAGE_HEADER] !== CLIENT_PAGE_VERSION) {
    let named: string | undefined
    const response = await adminPage(ctx, url, req, {
      ...options,
      documentTitle: () => named,
      body: async (_, frame) => {
        const data = await options.prepare(_, false, Promise.resolve(frame))
        named = options.titleOf?.(data)
        return options.view(_, frame, data)
      },
    })
    return withHeaders(response, { vary: 'X-Ket-Navigation, X-FaifoSuite-Page' })
  }

  const locale = ctx.localeOf(url, req)
  const _ = ctx.translate(locale)
  const framed = frameOf(ctx, url, req, options)
  const [frame, data, live] = await Promise.all([framed, options.prepare(_, true, framed), ctx.live(req)])
  const words = ['backend.', ...(options.words ?? ['sale_backend.'])]
  const selectMessages = (language: string) =>
    Object.fromEntries(
      Object.entries(live.messages?.[language] ?? {}).filter(([key]) =>
        words.some((prefix) => key.startsWith(prefix)),
      ),
    )
  const payload: ClientPagePayload<Data> = {
    locale,
    messages: { vi: selectMessages('vi'), [locale]: selectMessages(locale) },
    frame: clientFrame(frame),
    data,
  }
  return withHeaders(json(payload), {
    'cache-control': 'private, no-store',
    vary: 'X-Ket-Navigation, X-FaifoSuite-Page',
  })
}
