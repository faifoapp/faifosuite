// The two routes of an accounting list held in memory: its page, and the read its islands page
// through. Both answer from one permission-checked `rows`, so the page can carry the first answer.
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { RowListColumn, RowListProps } from '../../ui/client/row-list-island.tsx'
import { inScope } from '../../ui/scope.ts'
import { rowListLabels, rowListReadRoute } from '../backend/row-list-islands.ts'
import { parseListState } from '@faifoapp/ketjs'
import { rowListAnswer, rowListBar, rowListTarget } from '../backend/row-list-read.ts'
import { applyRowListState, type AnyRow, type RowListSpec } from '../backend/row-list.ts'
import { seeOther } from '../backend/forms.ts'
import type { PageAction, PageBlock, PageForm } from './components/page-data.ts'
import { type AccountingListData, accountingListView } from './components/list-view.tsx'
import { accountingClientPage, type Req, requireFunction } from './page.ts'
import { accountGroupLabel, accountSearchFunctions } from './route-kit.ts'

type Read = { ctx: ServeContext; url: URL; req: Req; _: Translator }
/** `target` is the list's own address, which a read names in its body. */
type ListRead = Read & { target: URL }

export type AccountingList = {
  path: string
  /** The function that reads the list; a viewer who may not call it gets neither the page nor the rows. */
  needs: string
  spec: RowListSpec
  /** Names the islands' regions and the search bar. */
  marker: string
  /** The module whose words these are, when another one adds the list. */
  module?: string
  /** Message keys, without the module's prefix. */
  words: { title: string; empty: string; emptyHint: string; create?: string }
  columns: (_: Translator) => RowListColumn[]
  /** Every row the viewer may read, with the fields the search bar and the table use. */
  rows: (read: ListRead) => Promise<{
    rows: AnyRow[]
    view: (row: AnyRow) => FaifoTableRow
    /** The footer's totals, over every row the search and filters leave. */
    summary?: string | ((matching: AnyRow[]) => string)
    /** Nothing was asked for yet, so an empty list says what to choose and not that nothing matched. */
    unasked?: boolean
  }>
  /** What the list is asked for besides its search: the parameters it owns, and their form. */
  filter?: {
    params: readonly string[]
    form: (read: ListRead) => Promise<Omit<PageForm, 'action' | 'method'>>
  }
  description?: (read: ListRead) => Promise<string | undefined>
  actions?: (read: ListRead) => Promise<PageAction[]>
  open: (url: URL, _: Translator) => RowListProps['open']
  /** How a group reads, for a list whose states are not a document's. */
  groupLabel?: (_: Translator, key: string, value: unknown) => string
  create?: { needs: string; href: (url: URL) => string }
  /** Where an address the list used to answer now leads. */
  moved?: (read: Omit<Read, '_'>) => Promise<string | null> | string | null
}

/** The rest of the list's query, which its filter form keeps: search, columns, scope. */
const heldQuery = (target: URL, params: readonly string[]) =>
  Object.fromEntries(
    [...new Set(target.searchParams.keys())]
      .filter((key) => key !== 'page' && !params.includes(key))
      .map((key) => [key, target.searchParams.getAll(key)]),
  )

type Serve = (ctx: ServeContext) => Route

/** What a page shows with its list: work under it, and the guide of another module's screen. */
type Beside = { blocks?: (_: Translator) => PageBlock[]; help?: TemplateResult | null }

/** An accounting list as two handlers, for a route that does more than show it. */
export const accountingList = (list: AccountingList) => {
  const readPath = `${list.path}/read`
  const search = { name: list.marker, bodyId: `${list.marker}-list`, functions: accountSearchFunctions }
  const own = list.module ?? 'account_backend'
  const t = (_: Translator, key: string) => _(`account_backend.${key}`)
  const word = (_: Translator, key: string) => _(`${own}.${key}`)
  const answer = async (read: Read, target: URL) => {
    const { ctx, url, req, _ } = read
    const { rows, view, summary, unasked } = await list.rows({ ...read, target })
    const found = await rowListAnswer(ctx, url, req, {
      spec: list.spec,
      target,
      rows,
      view,
      search,
      groupLabel: (key, value) => (list.groupLabel ?? accountGroupLabel)(_, key, value),
      filters: unasked ? undefined : list.filter?.params,
    })
    if (!summary) return found
    const matching = () => applyRowListState(list.spec, parseListState(list.spec, target).state, rows)
    return { ...found, summary: typeof summary === 'string' ? summary : summary(matching()) }
  }
  return {
    page: async (ctx: ServeContext, url: URL, req: Req, beside: Beside = {}) => {
      await requireFunction(ctx, list.needs, url, req)
      const moved = await list.moved?.({ ctx, url, req })
      if (moved) return seeOther(moved)
      const create = list.create && (await ctx.allows(list.create.needs, url, req)) ? list.create : null
      return accountingClientPage<AccountingListData>(ctx, url, req, {
        title: `${own}.${list.words.title}`,
        active: list.path,
        view: accountingListView,
        help: beside.help ?? undefined,
        prepare: async (_) => {
          const target = rowListTarget(url, `${url.pathname}${url.search}`, list.path)!
          const read = { ctx, url, req, _, target }
          const [initial, form, description, actions] = await Promise.all([
            answer(read, target),
            list.filter?.form(read),
            list.description?.(read),
            list.actions?.(read),
          ])
          return {
            title: word(_, list.words.title),
            description,
            actions,
            filter: form
              ? {
                  ...form,
                  action: list.path,
                  method: 'get',
                  hidden: { ...heldQuery(target, list.filter!.params), ...form.hidden },
                }
              : null,
            create: create
              ? {
                  label: list.words.create ? word(_, list.words.create) : t(_, 'action.create'),
                  path: create.href(url),
                }
              : null,
            blocks: beside.blocks?.(_),
            list: {
              read: inScope(url, readPath),
              href: `${target.pathname}${target.search}`,
              initial,
              marker: search.bodyId,
              lang: _.locale,
              columns: list.columns(_),
              labels: rowListLabels(_, {
                empty: word(_, list.words.empty),
                emptyHint: word(_, list.words.emptyHint),
                announce: t(_, 'list.announce'),
                announceNone: t(_, 'list.announceNone'),
              }),
              controls: {
                kind: 'bar',
                config: initial.search ?? (await rowListBar(ctx, url, req, list.spec, target, search)),
              },
              open: list.open(url, _),
              chooseColumns: true,
              // The form and its refusal are drawn by the page, so another period is another page.
              pin: list.filter ? [...list.filter.params] : undefined,
              // Pages already read come back at once, and are dropped when a record is written.
              // A page read again behind the one shown must not take back text typed meanwhile, and rows
              // that answer an earlier query are not followed.
            },
          }
        },
      })
    },
    read: rowListReadRoute(async (ctx, url, req, href) => {
      if (!(await ctx.allows(list.needs, url, req))) return null
      const target = rowListTarget(url, href, list.path)
      if (!target) return undefined
      return answer({ ctx, url, req, _: ctx.translate(ctx.localeOf(url, req)) }, target)
    }),
  }
}

/** The two routes of a list that is a page of its own. */
export const accountingListRoutes = <const Path extends string>(list: AccountingList & { path: Path }) => {
  const { page, read } = accountingList(list)
  return {
    [list.path]:
      (ctx: ServeContext): Route =>
      async (url, req) =>
        req.method === 'GET' ? page(ctx, url, req) : text('GET', { status: 405 }),
    [`${list.path}/read`]: read,
  } as Record<Path | `${Path}/read`, Serve>
}

/** The badge column of a record that is archived rather than deleted; its row carries `status`. */
export const activeColumn = (_: Translator): RowListColumn => ({
  key: 'active',
  label: t0(_, 'field.active'),
  kind: 'status',
  format: {
    kind: 'status',
    field: 'status',
    tones: {
      active: { label: t0(_, 'active'), tone: 'positive' },
      archived: { label: t0(_, 'archived'), tone: 'neutral' },
    },
  },
})
const t0 = (_: Translator, key: string) => _(`account_backend.${key}`)
export const activeStatus = (row: AnyRow) => (row.active === false ? 'archived' : 'active')
