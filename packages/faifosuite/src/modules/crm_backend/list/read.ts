// What a CRM list answers for an address: its rows, its search bar and the links under it. The page
// draws the first answer with this and the islands read every later one through `importListRead`.
import { randomUUID } from 'node:crypto'
import type { Row, ServeContext, Translator } from '@faifoapp/ketjs'
import type { FaifoTableColumn } from 'faifo-design'
import { copyScope } from '../../../ui/scope.ts'
import { rowListLabels } from '../../backend/row-list-islands.ts'
import { rowListTarget } from '../../backend/row-list-read.ts'
import type { Req } from '../../backend/screen.ts'
import { searchFilterLabels } from '../../backend/search-filter.ts'
import { COLLECTION_PATH, linkFrom, say } from '../import/model.ts'
import type { Lang } from '../import/model.ts'
import { listHref, pathOf } from './address.ts'
import type { CrmListProps, ListAnswer, ListParams, ListRow } from './types.ts'

export type ListFilter = { param: string; label: string; options: Array<{ value: string; label: string }> }

export type ListRequest = {
  ctx: ServeContext
  /** The list's own address; what a row links to and what is read keep its scope. */
  url: URL
  req: Req
  lang: Lang
  _: Translator
  search: string
  offset: number
  limit: number
  /** The choice of one filter, when it is one the list offers. */
  chosen: (param: string) => string
}

export type ListSpec = {
  screen: string
  path: string
  grant: string
  pageSize: number
  params: ListParams
  search: [vi: string, en: string]
  /** `{total}` counts the rows of the whole result. */
  total: [vi: string, en: string]
  empty: [vi: string, en: string]
  emptyHint: [vi: string, en: string]
  columns: (_: Translator, lang: Lang) => FaifoTableColumn[]
  filters?: (
    request: Pick<ListRequest, 'ctx' | 'url' | 'req' | 'lang'>,
  ) => Promise<ListFilter[]> | ListFilter[]
  read: (request: ListRequest) => Promise<{ rows: ListRow[]; total: number; offset: number }>
}

export const langOf = (ctx: ServeContext, url: URL, req: Req): Lang =>
  ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'

export const readList = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  spec: ListSpec,
): Promise<ListAnswer> => {
  const { params, pageSize } = spec
  const lang = langOf(ctx, url, req)
  const _ = ctx.translate(ctx.localeOf(url, req))
  const target = new URL(listHref(url, params), url)
  const search = (target.searchParams.get(params.search) ?? '').trim().slice(0, 100)
  if (search) target.searchParams.set(params.search, search)
  else target.searchParams.delete(params.search)
  const filters = (await spec.filters?.({ ctx, url: target, req, lang })) ?? []
  for (const filter of filters)
    if (!filter.options.some((option) => option.value === target.searchParams.get(filter.param)))
      target.searchParams.delete(filter.param)
  const chosen = (param: string) => target.searchParams.get(param) ?? ''

  const asked = Math.min(10_000_000, Math.floor(Number(chosen(params.page.name)) || 0))
  const wanted = Math.max(0, params.page.by === 'page' ? (asked - 1) * pageSize : asked)
  const read = (offset: number) =>
    spec.read({ ctx, url: target, req, lang, _, search, offset, limit: pageSize, chosen })
  let result = await read(wanted)
  if (result.offset >= result.total && result.offset > 0)
    result = await read(Math.max(0, Math.ceil(result.total / pageSize) - 1) * pageSize)
  const page = Math.floor(result.offset / pageSize) + 1
  const pages = Math.max(1, Math.ceil(result.total / pageSize))

  const at = (next: number) => {
    const link = new URL(target)
    if (next > 1)
      link.searchParams.set(
        params.page.name,
        String(params.page.by === 'page' ? next : (next - 1) * pageSize),
      )
    else link.searchParams.delete(params.page.name)
    return pathOf(link)
  }
  const clear = copyScope(target, new URL(spec.path, target))
  for (const name of params.pin) if (chosen(name)) clear.searchParams.set(name, chosen(name))
  const options = filters.flatMap((filter) =>
    filter.options.map((option) => ({
      id: `${filter.param}:${option.value}`,
      label: option.label,
      active: chosen(filter.param) === option.value,
      group: filter.param,
      groupLabel: filter.label,
    })),
  )
  const active = options.filter((option) => option.active)
  return {
    query: { q: search, page },
    href: at(page),
    total: result.total,
    page,
    pages,
    pageSize,
    summary: say({ lang }, ...spec.total).replace(
      '{total}',
      result.total.toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN'),
    ),
    rows: result.rows,
    groups: null,
    counts: {},
    isEmpty: !result.total && !search && !active.length && !params.pin.some((name) => chosen(name)),
    sort: {},
    sorted: null,
    previous: page > 1 ? at(page - 1) : null,
    next: page < pages ? at(page + 1) : null,
    clear: pathOf(clear),
    search: {
      name: `crm-${spec.screen}-filter`,
      query: search,
      applyOnInput: true,
      // Without filters the bar is the search field alone, not a filter button that opens nothing.
      ...(filters.length ? {} : { presentation: 'expanded' as const }),
      capabilities: { groupBy: false, favorites: false, customFilters: false },
      facets: active.map(({ id, label }) => ({ id, label, type: 'filter' as const })),
      filters: options,
      groupBy: [],
      favorites: [],
      customFilterFields: [],
      labels: searchFilterLabels(_, { searchPlaceholder: say({ lang }, ...spec.search) }),
    },
  }
}

/** The list a page opens with: its first answer travels in the page, so nothing is read twice. */
export const listProps = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  spec: ListSpec,
  own: Partial<Pick<CrmListProps, 'createHref' | 'covered' | 'selection' | 'checked'>> & {
    create?: string
  } = {},
): Promise<CrmListProps> => {
  const lang = langOf(ctx, url, req)
  const _ = ctx.translate(ctx.localeOf(url, req))
  const { create, ...rest } = own
  const initial = await readList(ctx, url, req, spec)
  const t = (labels: [string, string]) => say({ lang }, ...labels)
  return {
    key: randomUUID(),
    read: linkFrom(initial.href, COLLECTION_PATH, { screen: spec.screen }),
    href: initial.href,
    marker: `crm-${spec.screen}`,
    lang,
    params: spec.params,
    columns: spec.columns(_, lang),
    labels: rowListLabels(_, {
      empty: t(spec.empty),
      emptyHint: t(spec.emptyHint),
      announce: say({ lang }, 'Đang hiện {from}–{to} / {total}', 'Showing {from}–{to} of {total}'),
      announceNone: say({ lang }, 'Không có kết quả phù hợp', 'No matching results'),
      ...(create ? { create } : {}),
    }),
    initial,
    ...rest,
  }
}

/** The islands' read: one address of the list named by `?screen=`, for whoever may open its page. */
export const importListRead =
  (specs: readonly ListSpec[]) => async (ctx: ServeContext, url: URL, req: Req, href: unknown) => {
    const spec = specs.find((candidate) => candidate.screen === url.searchParams.get('screen'))
    const target = spec && rowListTarget(url, href, spec.path)
    if (!spec || !target) return undefined
    return (await ctx.allows(spec.grant, target, req)) ? readList(ctx, target, req, spec) : null
  }

/** A row the table reads, from what the module's functions answer. */
export const rowsOf = (value: unknown, row: (row: Row) => ListRow): ListRow[] =>
  (Array.isArray(value) ? (value as Row[]) : []).map(row)
