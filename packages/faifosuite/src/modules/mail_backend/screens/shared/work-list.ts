// A person's work list whose own function already pages it (the inbox, my activities, the outbox):
// a search text, one choice of what is still open, and one page of rows for the collection islands.
import { json, text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext, Translator } from '@faifoapp/ketjs'
import { requestedPage } from '../../../../ui/client/collection-query.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { COLLECTION_PAGE_SIZE } from '../../../../ui/collection-state.ts'
import { recordWords } from '../../../backend/record-words.ts'
import { rowListTarget, type RowListAnswer } from '../../../backend/row-list-read.ts'
import { timezoneOf, type Req } from '../../../backend/screen.ts'
import { inScope } from '../../../../ui/scope.ts'
import { workListShape, type RowWords, type WorkList } from './work-list-shape.ts'

type SearchPage = {
  query: Row
  total: number
  page: number
  pages: number
  rows: Row[]
  counts: Row
  isEmpty: boolean
}

/** One page for the list's address: `null` when this viewer may not read it, `undefined` for another address. */
export const readWorkList =
  (list: WorkList) =>
  async (ctx: ServeContext, url: URL, req: Req, href: unknown): Promise<RowListAnswer | null | undefined> => {
    if (!(await ctx.allows(list.fn, url, req))) return null
    const target = rowListTarget(url, href, list.path)
    if (!target) return undefined
    const { param, options, widest, input } = list.facet
    const asked = target.searchParams.get(param)
    const facet = options.some((option) => option.value === asked) ? asked : null
    const q = (target.searchParams.get('q') ?? '').trim()
    const [found, timeZone] = await Promise.all([
      ctx.call(
        list.fn,
        {
          ...input(facet),
          ...(q ? { q } : {}),
          page: requestedPage(target.searchParams.get('page')),
          pageSize: COLLECTION_PAGE_SIZE,
        },
        url,
        req,
      ) as Promise<SearchPage>,
      timezoneOf(ctx, url, req),
    ])
    const _ = ctx.translate(ctx.localeOf(url, req))
    const at = (changes: { q: string; facet: string | null; page: number }): string => {
      const next = new URL(target)
      const put = (key: string, value: string | null) =>
        value ? next.searchParams.set(key, value) : next.searchParams.delete(key)
      put('q', changes.q)
      put(param, changes.facet)
      put('page', changes.page > 1 ? String(changes.page) : null)
      return `${next.pathname}${next.search}`
    }
    const { page, pages, total } = found
    return {
      query: { q, page },
      href: at({ q, facet, page }),
      total,
      page,
      pages,
      pageSize: COLLECTION_PAGE_SIZE,
      rows: found.rows.map((row) => list.row(row, { _, timeZone })),
      groups: null,
      counts: Object.fromEntries(
        options.flatMap(({ id }) => (id in found.counts ? [[id, Number(found.counts[id])]] : [])),
      ),
      isEmpty: found.isEmpty,
      sort: {},
      sorted: null,
      previous: page > 1 ? at({ q, facet, page: page - 1 }) : null,
      next: page < pages ? at({ q, facet, page: page + 1 }) : null,
      clear: at({ q: '', facet: widest, page: 1 }),
    }
  }

/** The list as its page draws it, with its first rows when a warm shell asked. */
export const workListProps = async (
  list: WorkList,
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
  client: boolean,
): Promise<RowListProps> => {
  const target = rowListTarget(url, `${url.pathname}${url.search}`, list.path)!
  const href = `${target.pathname}${target.search}`
  const initial = client ? await readWorkList(list)(ctx, url, req, href) : null
  return {
    ...workListShape(list, _, { href, read: inScope(url, list.readPath) }),
    ...(initial ? { initial } : {}),
  }
}

/** A dialog's one read: the row as the list's own function still shows it to this viewer. */
export const workListContext =
  <Data extends { lang: 'vi' | 'en' }>(
    list: WorkList,
    words: readonly string[],
    data: (
      row: Row,
      viewer: RowWords & { ctx: ServeContext; url: URL; req: Req },
    ) => Promise<Omit<Data, 'lang'>>,
  ) =>
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(list.fn, url, req))) return text('Forbidden', { status: 403 })
    const found = (await ctx.call(list.fn, { id: params.id }, url, req)) as SearchPage
    const row = found.rows[0]
    if (!row) return text('Not found', { status: 404 })
    const _ = ctx.translate(ctx.localeOf(url, req))
    const lang = _.locale === 'en' ? 'en' : 'vi'
    const timeZone = await timezoneOf(ctx, url, req)
    return json({
      data: { lang, ...(await data(row, { _, timeZone, ctx, url, req })) },
      messages: await recordWords(ctx, req, lang, words),
    })
  }
