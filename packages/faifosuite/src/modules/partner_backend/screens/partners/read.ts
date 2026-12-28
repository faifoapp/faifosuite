import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import type { FaifoTableGroup } from 'faifo-design'
import { PAGE_SIZE } from '../../../backend/paging.ts'
import { rowListTarget } from '../../../backend/row-list-read.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { formatNumber } from '../../../../ui/index.ts'
import { COUNT_FN, LIST_FN, LIST_PATH, PARTNER_SORTS } from '../../paths.ts'
import { partnerBar } from './bar.ts'
import { partnerRow } from './columns.ts'
import {
  clearHref,
  firstPages,
  groupPageOf,
  groupPageParam,
  listHref,
  queryOf,
  type PartnerQuery,
} from './query.ts'

type Req = Parameters<Route>[1]
type Input = Record<string, unknown>

/** The list's own read and count for one viewer. */
const readerFor = (ctx: ServeContext, url: URL, req: Req) => ({
  rows: (input: Input) => ctx.call(LIST_FN, input, url, req) as Promise<AnyRow[]>,
  count: async (input: Input) =>
    Number(((await ctx.call(COUNT_FN, input, url, req)) as { count: number }).count),
})

/**
 * The two groups of a grouped list, each counted, with one page of rows while it is open.
 * By state it counts both whatever `archived` says: its headings already tell them apart.
 */
const readGroups = async (
  _: Translator,
  target: URL,
  query: PartnerQuery,
  order: Input,
  read: ReturnType<typeof readerFor>,
): Promise<{ groups: FaifoTableGroup[]; total: number }> => {
  const base: Input = { search: query.q || undefined, role: query.role ?? undefined }
  const byState = query.groupBy === 'state'
  const filter = byState ? base : { ...base, includeArchived: query.archived }
  const counted = byState
    ? await Promise.all([
        read.count({ ...base, includeArchived: false }),
        read.count({ ...base, includeArchived: true }),
      ]).then(([active, all]) => [
        { id: 'active', label: _('partner_backend.state.active'), count: active },
        { id: 'archived', label: _('partner_backend.state.archived'), count: Math.max(0, all - active) },
      ])
    : await Promise.all(
        ['company', 'person'].map(async (id) => ({
          id,
          label: _(`partner.kind.${id}`),
          count: await read.count({ ...filter, kind: id }),
        })),
      )
  const groups = await Promise.all(
    counted.map(async (group): Promise<FaifoTableGroup> => {
      const open = !query.closed.includes(group.id)
      const closed = open ? [...query.closed, group.id] : query.closed.filter((id) => id !== group.id)
      const pages = Math.max(1, Math.ceil(group.count / PAGE_SIZE))
      const page = Math.min(groupPageOf(target, group.id), pages)
      const at = (next: number) =>
        listHref(target, { [groupPageParam(group.id)]: next > 1 ? String(next) : null })
      const from = (page - 1) * PAGE_SIZE
      return {
        ...group,
        open,
        href: listHref(target, { closed: closed.join(',') || null }),
        ...(open && group.count
          ? {
              rows: (
                await read.rows({
                  ...filter,
                  ...order,
                  groupBy: [query.groupBy],
                  groupPath: [group.id],
                  limit: PAGE_SIZE,
                  offset: from,
                })
              ).map(partnerRow),
            }
          : {}),
        ...(open && pages > 1
          ? {
              pager: {
                label: `${formatNumber(_.locale, from + 1)}–${formatNumber(_.locale, Math.min(from + PAGE_SIZE, group.count))} / ${formatNumber(_.locale, group.count)}`,
                ...(page > 1 ? { prev: at(page - 1) } : {}),
                ...(page < pages ? { next: at(page + 1) } : {}),
              },
            }
          : {}),
      }
    }),
  )
  return { groups, total: counted.reduce((sum, group) => sum + group.count, 0) }
}

/** One page of partners for the list address the island asks about. */
export const readPartners = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  href: unknown,
): Promise<RowListAnswer | null | undefined> => {
  if (!(await ctx.allows(LIST_FN, url, req)) || !(await ctx.allows(COUNT_FN, url, req))) return null
  const target = rowListTarget(url, href, LIST_PATH)
  if (!target) return undefined
  const _ = ctx.translate(ctx.localeOf(url, req))
  const query = queryOf(target)
  const read = readerFor(ctx, url, req)
  const order: Input = { sortField: query.sort.key, sortDirection: query.sort.dir }
  const filter: Input = {
    search: query.q || undefined,
    role: query.role ?? undefined,
    includeArchived: query.archived,
  }

  const grouped = query.groupBy ? await readGroups(_, target, query, order, read) : null
  const total = grouped?.total ?? (await read.count(filter))
  const pages = grouped ? 1 : Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = grouped ? 1 : Math.min(query.page, pages)
  const rows = grouped
    ? []
    : await read.rows({ ...filter, ...order, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE })
  const pageHref = (next: number) => listHref(target, { page: next > 1 ? String(next) : null })
  const withId = query.cols.includes('id')
  return {
    query: { q: query.q, page },
    href: pageHref(page),
    total,
    page,
    pages,
    pageSize: PAGE_SIZE,
    summary: _('partner_backend.screen.results', { count: formatNumber(_.locale, total) }),
    rows: rows.map(partnerRow),
    groups: grouped?.groups ?? null,
    counts: {},
    // "None yet" is only true of the whole directory: an archived partner may still be in it.
    isEmpty:
      total === 0 &&
      !query.q &&
      !query.role &&
      (query.archived || query.groupBy === 'state' || (await read.count({ includeArchived: true })) === 0),
    sort: Object.fromEntries(
      PARTNER_SORTS.map((key) => {
        const descending = query.sort.key === key && query.sort.dir === 'asc'
        return [
          key,
          listHref(target, {
            ...firstPages(target),
            sort: key === 'name' && !descending ? null : key,
            dir: descending ? 'desc' : null,
          }),
        ]
      }),
    ),
    sorted: { key: query.sort.key, dir: query.sort.dir },
    previous: !grouped && page > 1 ? pageHref(page - 1) : null,
    next: !grouped && page < pages ? pageHref(page + 1) : null,
    clear: clearHref(target),
    search: partnerBar(_, target, query),
    menus: [
      {
        id: 'cols',
        label: _('backend.table.columns'),
        items: [
          {
            id: 'id',
            label: _('backend.table.id'),
            active: withId,
            href: listHref(target, {
              cols: (withId ? query.cols.filter((key) => key !== 'id') : [...query.cols, 'id']).join(','),
            }),
          },
        ],
      },
    ],
  }
}
