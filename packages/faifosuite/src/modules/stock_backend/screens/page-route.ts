import { text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext, Translator } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import type { IslandProps, JSXChild } from '@faifoapp/ketjs-view'
import type { RowListSpec } from '../../backend/row-list.ts'
import { rowListSearch } from '../../backend/row-list.ts'
import { adminClientPage } from '../../backend/client-page.ts'
import { selectionLabel as resolveSelection } from '../../backend/screen.ts'
import type { AnyRow, Req } from '../../backend/screen.ts'
import { optionalRead } from '../../backend/optional-read.ts'
import { formatDateTime } from '../../../ui/date-format.ts'
import type { RecordPageData, SearchedList, StockListPage } from './page-view.tsx'
import type { ClientPageView } from '../../../ui/client-page.ts'
import { localizeGeneratedRecords } from '../generated-names.ts'
import { inScope } from '../../../ui/scope.ts'

type May = (fn: string) => Promise<boolean>

/** The page of a list whose islands read its rows. A reader without `read` meets the locked page. */
export const listPageRoute =
  <Props extends IslandProps>(
    page: StockListPage<Props>,
    options: {
      read: string
      words: readonly string[]
      props: (_: Translator, url: URL, may: May) => Props | Promise<Props>
      createHref?: (url: URL, may: May) => Promise<string | null>
    },
  ) =>
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const may: May = (fn) => ctx.allows(fn, url, req)
    const allowed = await may(options.read)
    if (!allowed && !page.locks) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: page.title,
      ...(allowed ? {} : { status: 403 }),
      words: options.words,
      view: page.view,
      prepare: async (_) =>
        allowed
          ? {
              props: await options.props(_, url, may),
              createHref: (await options.createHref?.(url, may)) ?? null,
            }
          : { props: null },
    })
  }

/** The markup of an island or a joint, for a client answer to carry as text. */
export const markupOf = (part: JSXChild): string => renderToString(html`${part}`)

type Refused = 'forbidden' | 'missing' | 'locked'
type Joint = { joint: string; props: Row }
type RecordPage = Joint & { title: string; after?: Joint }
type RecordPageOptions = {
  words: readonly string[]
  /** The list the record belongs to, lit in the sidebar. */
  active?: string
}

/** Answer with one record's page: its joint is the page, `after` what a module adds below it. */
export const recordPage = (
  ctx: ServeContext,
  url: URL,
  req: Req,
  view: ClientPageView<RecordPageData>,
  { words, active }: RecordPageOptions,
  page: RecordPage,
) =>
  adminClientPage<RecordPageData>(ctx, url, req, {
    title: page.title,
    translate: false,
    ...(active ? { active } : {}),
    words,
    view,
    prepare: async (_) => {
      const joint = async ({ joint, props }: Joint) => markupOf(await ctx.joint(url, req, joint, props))
      return {
        title: page.title,
        island: await joint({
          joint: page.joint,
          props: { title: page.title, loading: _('backend.relation.loading'), ...page.props },
        }),
        ...(page.after ? { after: await joint(page.after) } : {}),
      }
    },
  })

/** A record's page. `load` answers `missing` for a record that is gone and `locked` for one kept from the reader. */
export const recordPageRoute =
  (
    view: ClientPageView<RecordPageData>,
    options: RecordPageOptions & {
      /** The locked page's title message. */
      lockedTitle?: string
      load: (
        ctx: ServeContext,
        url: URL,
        req: Req,
        id: string,
        _: Translator,
      ) => Promise<RecordPage | Refused>
    },
  ) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const _ = ctx.translate(ctx.localeOf(url, req))
    const page = await options.load(ctx, url, req, params.id ?? 'new', _)
    if (page === 'forbidden') return text('Forbidden', { status: 403 })
    if (page === 'missing') return text('Not found', { status: 404 })
    if (page !== 'locked') return recordPage(ctx, url, req, view, options, page)
    return adminClientPage<RecordPageData>(ctx, url, req, {
      title: options.lockedTitle!,
      status: 403,
      words: options.words,
      view,
      prepare: () => ({ locked: true }),
    })
  }

/** Every stock list shares one set of search-filter functions; see `functions.ts`. */
export const stockSearchFunctions = {
  apply: 'stock_backend.applySearchFilter',
  saveFavorite: 'stock_backend.saveSearchFavorite',
  deleteFavorite: 'stock_backend.deleteSearchFavorite',
  setDefaultFavorite: 'stock_backend.setDefaultSearchFavorite',
}

/**
 * A group heading in the reader's language: a selection code reads as its
 * label, anything else — a warehouse or location name — reads as itself.
 */
const GROUP_MESSAGES: Record<string, string> = {
  state: 'state',
  usage: 'usage',
  code: 'pickingType',
  createBackorder: 'backorder',
  trigger: 'trigger',
  receptionSteps: 'receptionSteps',
  deliverySteps: 'deliverySteps',
}
export const stockGroupLabel = (_: Translator, key: string, value: unknown): string => {
  const raw = value == null ? '' : String(value)
  if (!raw) return _('backend.chrome.groupEmpty')
  const message = `stock_backend.${GROUP_MESSAGES[key] ?? key}.${raw}`
  return _.resolves(message) ? _(message) : raw
}

/** The rows the search bar leaves, with the bar's markup, for a list the page holds whole. */
export const searchedRows = async <R extends AnyRow & { href: string }>(
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
  options: {
    spec: RowListSpec
    rows: readonly R[]
    name: string
    placeholder?: string
    groupLabels?: boolean
  },
): Promise<Pick<SearchedList<R>, 'rows' | 'groups' | 'searchBar' | 'noMatch'>> => {
  const { frame, rows, groups } = await rowListSearch(ctx, url, req, {
    spec: options.spec,
    rows: options.rows,
    frame: {},
    name: `${options.name}-filter`,
    bodyId: `${options.name}-list`,
    functions: stockSearchFunctions,
    ...(options.placeholder ? { labels: { searchPlaceholder: options.placeholder } } : {}),
    ...(options.groupLabels === false
      ? {}
      : { groupLabel: (key: string, value: unknown) => stockGroupLabel(_, key, value) }),
  })
  return {
    rows,
    ...(groups ? { groups } : {}),
    ...(options.rows.length && !rows.length ? { noMatch: true } : {}),
    searchBar: markupOf(frame.chrome!.searchContent),
  }
}

export const crossSite = (req: Req): boolean => {
  const origin = req.headers.origin as string | undefined
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

export const recordOptions = (rows: AnyRow[]) =>
  rows.map((row) => ({ value: String(row.id), label: String(row.name) }))

/** A stable stock code in the reader's language; the code itself survives as data. */
export const selectionLabel = (_: Translator, group: string, value: unknown): string =>
  resolveSelection(_, 'stock_backend', group, value)

/** What a form that came back refused shows above its fields. */
export const invalidMessage = (url: URL, _: Translator) =>
  url.searchParams.has('invalid') ? [_('stock_backend.error.invalid')] : undefined

/** A path with one more query value, in the reader's language. */
export const withQuery = (url: URL, path: string, query: string): string => inScope(url, `${path}?${query}`)

/** A moment as the company reads it: its accounting time zone, not the server's. */
export const dateTimeLabel = (value: unknown, lang: string, timeZone: string): string => {
  const raw = String(value ?? '')
  if (!raw) return ''
  const date = new Date(raw)
  return Number.isNaN(date.getTime())
    ? raw
    : formatDateTime(lang === 'vi' ? 'vi-VN' : 'en-US', date, {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone,
      })
}

const generatedNames = { 'stock.listLocations': 'location', 'stock.listPickingTypes': 'pickingType' } as const

/** Records another list names, in the reader's language; none for a reader who may not list them. */
export const readNamed = async (ctx: ServeContext, url: URL, req: Req, fn: string): Promise<AnyRow[]> => {
  const rows = await optionalRead<AnyRow[]>(ctx, fn, {}, url, req, [])
  const kind = generatedNames[fn as keyof typeof generatedNames]
  return kind ? localizeGeneratedRecords(ctx.translate(ctx.localeOf(url, req)), rows, kind) : rows
}

export const completeLocationName = (row: AnyRow, nameById: Map<string, string>) =>
  String(row.parentPath)
    .split('/')
    .filter(Boolean)
    .map((id) => nameById.get(id) ?? id)
    .join(' / ')
