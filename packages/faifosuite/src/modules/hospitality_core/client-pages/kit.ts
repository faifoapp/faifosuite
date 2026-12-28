// How a hotel page is registered in the browser. Each area lists its own pages in the file beside this one.
import type { ClientPageView } from '../../../ui/client-page.ts'
import { framedPageRoute, outlineWords, type PageOutline } from '../../../ui/framed-page.tsx'
import { hospitalityCollectionView } from '../screens/collection-view.ts'
import { pageTitles } from '../screens/page-titles.ts'
import { hospitalityPageView } from '../screens/page-view.tsx'

export type PageTitle = keyof typeof pageTitles.vi

const framed = framedPageRoute(outlineWords('hospitality_core', pageTitles))
export const named = (title: PageTitle) => `hospitality_core.${title}`

/** One page at its full address, which the route check reads, with the outline shown until the server answers. */
export const page = <Data>(
  path: string,
  view: ClientPageView<Data>,
  outline: PageOutline,
  options?: { except?: readonly string[] },
) => framed(path, hospitalityPageView(view), outline, options)

/** The pages one area registers. */
export type HospitalityPages = readonly ReturnType<typeof framed>[]

/** A list whose toolbar and rows are the islands `<prefix>-controls` and `-results`, with a pager of its own if named. */
export const list = (title: PageTitle, prefix: string, footer = false): PageOutline => ({
  title: named(title),
  shape: 'list',
  islands: {
    controls: `${prefix}-controls`,
    body: `${prefix}-results`,
    ...(footer ? { footer: `${prefix}-footer` } : {}),
  },
})

/** A record is named by its answer: until then the page carries `title`. `island` draws the page's body. */
export const record = (title: PageOutline['title'], island?: string): PageOutline => ({
  title,
  shape: 'record',
  ...(island ? { width: 'wide', islands: { body: island } } : {}),
})

/** A page whose server route answers with `renderHospitalityCollection`. */
export const collection = (path: string, title: PageTitle) =>
  page(path, hospitalityCollectionView, list(title, 'hospitality.collection'))
