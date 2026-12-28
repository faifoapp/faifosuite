import { text, type RouteResult, type Translator } from '@faifoapp/ketjs'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { adminClientPage } from '../../backend/client-page.ts'
import { adminPage } from '../../backend/screen.ts'
import { CLIENT_PAGE_HEADER, type ClientPageView } from '../../../ui/client-page.ts'
import { inPlaceFormNotice } from '../../../ui/form.tsx'
import type { Frame } from '../../../ui/layout.tsx'
import { markupOf } from '../../../ui/markup-data.ts'
import { recordIslandView } from './record-island-page.tsx'
import { hospitalityPageView, type HospitalityPageData } from './page-view.tsx'
import { hospitalityScreenHelp } from './screen-help.tsx'

type PageOptions = Parameters<typeof adminClientPage>[3]

const pageTitle = (_: Translator, options: { title: string; translate?: boolean }) =>
  options.translate === false ? options.title : _(options.title)

const formNotice = (_: Translator) =>
  inPlaceFormNotice(_('hospitality_core.feedback.unknownPostResult'), 'screen')

/**
 * A page only the server draws: a refused form, or an old address of a page that now has a client view. It keeps the
 * screen-owned help and POST notices in the content slot. A client page asking for its data is refused, so the
 * browser opens the address as a document.
 */
export const hospitalityAdminPage = async (
  ...[ctx, url, req, options]: Parameters<typeof adminPage>
): Promise<RouteResult> =>
  req.method === 'GET' && req.headers[CLIENT_PAGE_HEADER]
    ? text('This address opens as a document', { status: 406 })
    : adminPage(ctx, url, req, {
        ...options,
        body: async (_, frame) => {
          const help = hospitalityScreenHelp(url, pageTitle(_, options), ctx.localeOf(url, req))
          return options.body(_, {
            ...frame,
            extras: {
              ...frame.extras,
              'screen.form-notice': formNotice(_),
              'screen.help': help ?? undefined,
            },
          })
        },
      })

/**
 * Answer a Hospitality page as a document or as the data its client view draws. `view` is the screen's own;
 * `client-pages.ts` registers the same one through `hospitalityPageView`.
 */
export const hospitalityClientPage = <Data,>(
  ctx: Parameters<typeof adminClientPage>[0],
  url: URL,
  req: Parameters<typeof adminClientPage>[2],
  {
    prepare,
    view,
    ...options
  }: Omit<PageOptions, 'prepare' | 'view'> & {
    prepare: (translate: Translator, client: boolean, frame: Promise<Frame>) => Data | Promise<Data>
    view: ClientPageView<Data>
  },
) =>
  adminClientPage<HospitalityPageData<Data>>(ctx, url, req, {
    ...options,
    // The shell's own words, and none of another module's, unless the screen names them.
    words: options.words ?? [],
    view: hospitalityPageView(view),
    prepare: async (_, client, frame) => ({
      page: await prepare(_, client, frame),
      help: markupOf(hospitalityScreenHelp(url, pageTitle(_, options), ctx.localeOf(url, req))),
      notice: markupOf(formNotice(_)),
    }),
  })

/** Answer a page that is one record island: `island` is what the record's page joint returned. */
export const hospitalityRecordPage = (
  ctx: Parameters<typeof adminClientPage>[0],
  url: URL,
  req: Parameters<typeof adminClientPage>[2],
  { title, island }: { title: string; island: JSXChild },
) =>
  hospitalityClientPage(ctx, url, req, {
    title,
    translate: false,
    view: recordIslandView,
    prepare: () => ({ title, island: markupOf(island) ?? '' }),
  })
