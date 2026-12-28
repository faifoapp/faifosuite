// One page of the documents that name a partner — orders, invoices, payments — as the database
// answers it: filtered, sorted, counted and grouped there, for the list state a screen's URL holds.
//
// Two things a reader narrows by are not a column of the document. The partner's name is resolved to
// partner ids first, in the words the reader sees. The accounting day of a document written before the
// day was stored is its instant in the company's calendar.
import {
  and,
  bucketEq,
  compileListFilter,
  dateBucket,
  eq,
  from,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  not,
  or,
  validateListState,
} from '@faifoapp/ketjs'
import type {
  AggregateSpec,
  Col,
  Ctx,
  Expr,
  FilterNode,
  FilterRule,
  GroupRow,
  ListFieldType,
  ListSearchSpec,
  ListState,
  Order,
  Query,
  Row,
  Table,
} from '@faifoapp/ketjs'
import { AUTHORIZATION_READ_EFFECTS, effectiveFunctionKeys } from '../user/authorization.ts'

/** The key the partner's name is searched, filtered and grouped by; no column holds it. */
const PARTNER_NAME = 'partnerName'
/** As many ids as one statement names before they are cut to the partners the documents name. */
const MANY_PARTNERS = 10_000
const LOOKUP_BATCH = 10_000
/**
 * As many values as a list's condition binds: SQLite may stop at 32,766 a statement, PostgreSQL at 65,535.
 * What is left is for the few a page adds, such as its own days.
 */
const MAX_BOUND = 30_000
const MAX_PAGE = 100
/** Groups shown per level, and one more to tell whether another page follows. */
const MAX_GROUPS = 51

const EMPTY_STATE: ListState = {
  presets: [],
  filters: [],
  groupBy: [],
  sort: [],
  openGroups: [],
  groupPages: {},
  page: 1,
  includeArchived: false,
}

/** What the list functions take besides their own arguments. */
export const documentPageInput = {
  listState: 'json?',
  /** `rows` (one page), `count` (the page without rows) or `groups` (one level, under `path`). */
  listMode: 'text?',
  path: 'json?',
  cursor: 'text?',
  timezone: 'text?',
} as const

/** What a function answering with `documentPage` reads besides its own documents. */
export const DOCUMENT_PAGE_EFFECTS = ['read:partner.Partner', ...AUTHORIZATION_READ_EFFECTS]

/** Partner names are for who may list partners, whoever calls: nothing in the arguments says so. */
const mayReadPartners = async (ctx: Ctx): Promise<boolean> => {
  if (!ctx.manifest.permissions.coverageRequired) return true
  if (!ctx.actor) return false
  const held = await effectiveFunctionKeys(ctx, ctx.actor)
  return held === null || held.includes('partner.listPartners')
}

export type DocumentPageSpec = {
  key: string
  table: Table
  /** The documents the list holds before its URL narrows it. */
  where: Expr[]
  columns: readonly string[]
  /** Text columns the search box matches, besides the partner's name. */
  searchable: readonly string[]
  filterable: readonly { key: string; type: ListFieldType; choices?: readonly string[] }[]
  groupable: readonly string[]
  sortable: readonly string[]
  presets: readonly { key: string; group: string; expr: Expr }[]
  /** The order nobody asked for, which also settles ties. */
  order: readonly Order[]
  pageSize: number
  /** The document's civil day, searched as the text it shows. */
  day?: { key: string; legacy?: { instant: Col; timezone: string } }
  /** Totals over the whole list, whatever the URL narrows it to. */
  totals?: readonly string[]
}

export type DocumentPage = {
  rows: Row[]
  total: number
  pageSize: number
  isEmpty: boolean
  /** The groups of `totals`, counted. */
  summary: { groups: GroupRow[] }
}

const text = (value: unknown): string => (value == null ? '' : String(value))

/** Vietnamese without its marks: what people type when they do not type accents. */
const bare = (value: string): string =>
  value
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/đ/gu, 'd')

/** "nguyen" finds "Nguyễn"; a search typed with accents finds only what it spells. */
export const partnerNameMatches = (name: string, typed: string): boolean => {
  const asked = typed.trim().toLocaleLowerCase()
  return name.toLocaleLowerCase().includes(asked) || (bare(asked) === asked && bare(name).includes(asked))
}

/** A pattern every matching name fits: letters that can carry a mark are left open. */
const candidates = (typed: string): string =>
  `%${bare(typed).replace(/[^bcfghjklmnpqrstvwxz0-9]+/gu, '%')}%`.replace(/%+/gu, '%')

const NEGATED: Partial<Record<FilterRule['operator'], FilterRule['operator']>> = {
  notContains: 'contains',
  notEquals: 'equals',
  isNotSet: 'isSet',
}

const ruleHolds = (name: string, operator: FilterRule['operator'], asked: string): boolean => {
  if (operator === 'contains') return name.toLocaleLowerCase().includes(asked.toLocaleLowerCase())
  if (operator === 'startsWith') return name.toLocaleLowerCase().startsWith(asked.toLocaleLowerCase())
  if (operator === 'equals') return name === asked
  throw new Error(`Invalid partner condition ${operator}`)
}

/** Any of many conditions, nested so that no database refuses the depth of one long chain. */
const anyOf = (parts: readonly Expr[]): Expr => {
  if (parts.length <= 100) return or(...parts)
  const size = Math.ceil(parts.length / 100)
  return or(
    ...Array.from({ length: Math.ceil(parts.length / size) }, (_, index) =>
      anyOf(parts.slice(index * size, (index + 1) * size)),
    ),
  )
}

/** How many values a statement binds for `expr`, on the database that binds the most. */
const boundBy = (expr: Expr): number => {
  if (expr.op === 'and' || expr.op === 'or') return expr.parts.reduce((sum, part) => sum + boundBy(part), 0)
  if (expr.op === 'not') return boundBy(expr.expr)
  if (expr.op === 'in') return expr.values.length
  if (expr.op === 'null') return 0
  return expr.op === 'bucket' ? 3 : 1
}

/** Every list of ids `expr` asks of the column `key`. */
const idsAsked = (expr: Expr | null, key: string): (readonly unknown[])[] => {
  if (!expr) return []
  if (expr.op === 'and' || expr.op === 'or') return expr.parts.flatMap((part) => idsAsked(part, key))
  if (expr.op === 'not') return idsAsked(expr.expr, key)
  return expr.op === 'in' && expr.col.name === key ? [expr.values] : []
}

/** The same condition for documents whose `key` is one of `ids`: it need not ask for any other. */
const asksOnly = (expr: Expr, key: string, ids: ReadonlySet<unknown>): Expr => {
  if (expr.op === 'and' || expr.op === 'or')
    return { ...expr, parts: expr.parts.map((part) => asksOnly(part, key, ids)) }
  if (expr.op === 'not') return { ...expr, expr: asksOnly(expr.expr, key, ids) }
  return expr.op === 'in' && expr.col.name === key
    ? { ...expr, values: expr.values.filter((id) => ids.has(id)) }
    : expr
}

/** The partners a list's documents name, by the names the reader may see. */
const partnersOf = (ctx: Ctx, list: DocumentPageSpec, readable: boolean) => {
  const P = ctx.table('partner.Partner')
  const partnerId = list.table.partnerId!
  let named: Promise<string[]> | undefined
  /** Every partner the list's documents name. */
  const onDocuments = () =>
    (named ??= ctx.db
      .group(
        from(list.table)
          .where(...list.where)
          .groupBy({ col: partnerId }),
      )
      .then((groups) => groups.flatMap((group) => (group.key[0] == null ? [] : [String(group.key[0])]))))

  const names = async (ids: readonly string[]): Promise<Map<string, string>> => {
    const found = new Map<string, string>()
    if (!readable) return found
    for (let offset = 0; offset < ids.length; offset += LOOKUP_BATCH) {
      const batch = ids.slice(offset, offset + LOOKUP_BATCH)
      const rows = await ctx.db.all(
        from(P).select(P.id!, P.name!).where(eq(P.active!, true), inArray(P.id!, batch)),
      )
      for (const row of rows) found.set(String(row.id), text(row.name))
    }
    return found
  }

  const among = async (pattern: string, holds: (name: string) => boolean): Promise<Expr> => {
    if (!readable) return inArray(partnerId, [])
    const rows = await ctx.db.all(
      from(P)
        .select(P.id!, P.name!)
        .where(eq(P.active!, true), ilike(P.name!, pattern, true)),
    )
    let ids = rows.filter((row) => holds(text(row.name))).map((row) => String(row.id))
    if (ids.length > MANY_PARTNERS) {
      const used = new Set(await onDocuments())
      ids = ids.filter((id) => used.has(id))
    }
    return inArray(partnerId, ids)
  }
  const without = (matching: Expr): Expr => or(isNull(partnerId), not(matching))
  const withName = async (): Promise<Expr> =>
    inArray(
      partnerId,
      [...(await names(await onDocuments()))].filter(([, name]) => name).map(([id]) => id),
    )

  return {
    names,
    /**
     * `query`, or when it binds more than a statement can, queries that share its documents out by
     * partner: each document is in one of them. All of them bind whatever else `query` asks, days included.
     */
    split: async (query: Query): Promise<Query[]> => {
      const { condition } = query
      const bound = condition ? boundBy(condition) : 0
      const asked = idsAsked(condition, partnerId.name)
      if (!condition || !asked.length || bound <= MAX_BOUND) return [query]
      const part = (ids: readonly string[], held: Expr) =>
        from(list.table).where(asksOnly(condition, partnerId.name, new Set(ids)), held)
      const used = await onDocuments()
      const besides = bound - asked.reduce((sum, ids) => sum + ids.length, 0)
      const size = Math.max(1, Math.floor((MAX_BOUND - besides) / (asked.length + 1)))
      const parts = [part([], isNull(partnerId))]
      for (let offset = 0; offset < used.length; offset += size) {
        const ids = used.slice(offset, offset + size)
        parts.push(part(ids, inArray(partnerId, ids)))
      }
      return parts
    },
    searched: (typed: string) => among(candidates(typed), (name) => partnerNameMatches(name, typed)),
    /** The documents of one group of names; `null` holds those whose partner has none to show. */
    inGroup: async (name: unknown): Promise<Expr> =>
      name == null
        ? without(await withName())
        : among(candidates(text(name)), (candidate) => candidate === text(name)),
    rule: async (rule: FilterRule): Promise<Expr> => {
      const positive = NEGATED[rule.operator] ?? rule.operator
      const asked = text(Array.isArray(rule.value) ? rule.value[0] : rule.value)
      const matching =
        positive === 'isSet'
          ? await withName()
          : await among(candidates(asked), (name) => ruleHolds(name, positive, asked))
      return positive === rule.operator ? matching : without(matching)
    },
  }
}

export async function documentPage(
  ctx: Ctx,
  args: Row,
  list: DocumentPageSpec,
): Promise<DocumentPage | GroupRow[]> {
  const { table, day } = list
  const state: ListState = { ...EMPTY_STATE, ...(args.listState as Partial<ListState>) }
  const timezone = text(args.timezone) || 'UTC'
  const column = (key: string): Col => {
    const col = table[key]
    if (!col) throw new Error(`Invalid field ${key} in ${list.key}`)
    return col
  }
  const typeOf = new Map(list.filterable.map((field) => [field.key, field.type]))
  // Reads the partner's name as text although no column holds it; its rules never reach the compiler.
  validateListState(
    { key: list.key, filterable: list.filterable.map((field) => ({ ...field, label: field.key })) },
    state,
  )
  const search: ListSearchSpec = {
    key: list.key,
    searchable: list.searchable.map((key) => ({ key, col: column(key) })),
    filterable: list.filterable
      .filter((field) => field.key !== PARTNER_NAME)
      .map((field) => ({ ...field, label: field.key, col: column(field.key) })),
    presets: list.presets.map((preset) => ({ ...preset, label: preset.key })),
  }
  const compile = (narrowed: Partial<ListState>, spec = search, zone = timezone): Expr | null =>
    compileListFilter(spec, { ...EMPTY_STATE, ...narrowed }, { timezone: zone })
  const partners = partnersOf(ctx, list, await mayReadPartners(ctx))

  /** The day condition, asked of the instant that tells the day of a document without one. */
  const onInstant = (operator: FilterRule['operator'], value: unknown): Expr => {
    const { key, legacy } = day!
    const byInstant: ListSearchSpec = {
      key: list.key,
      filterable: [{ key, label: key, col: legacy!.instant, type: 'datetime' }],
    }
    return compile({ filters: [{ kind: 'rule', field: key, operator, value }] }, byInstant, legacy!.timezone)!
  }

  /** Days whose text holds what was typed: a partial day is no range the database can compare. */
  const daysNamed = async (typed: string): Promise<Expr[]> => {
    if (!day || typed.length > 10 || !/^[\d-]+$/u.test(typed)) return []
    const col = column(day.key)
    const every = from(table).where(...list.where)
    const holds = (group: GroupRow) => group.key[0] != null && text(group.key[0]).includes(typed)
    const stored = await ctx.db.group(every.groupBy({ col }))
    const found = [
      inArray(
        col,
        stored.filter(holds).map((group) => text(group.key[0])),
      ),
    ]
    if (day.legacy && stored.some((group) => group.key[0] == null)) {
      const { instant, timezone: zone } = day.legacy
      const legacy = await ctx.db.group(
        every.where(isNull(col)).groupBy({ col: instant, interval: 'day', timezone: zone }),
      )
      // Days that follow each other are one range, which a row is compared with once.
      const runs: [string, string][] = []
      let open = false
      for (const group of legacy.sort((left, right) => (text(left.key[0]) < text(right.key[0]) ? -1 : 1))) {
        const named = holds(group)
        const value = text(group.key[0])
        if (named && open) runs.at(-1)![1] = value
        else if (named) runs.push([value, value])
        open = named
      }
      found.push(
        and(
          isNull(col),
          anyOf(runs.map(([first, last]) => and(onInstant('gte', first), onInstant('lte', last)))),
        ),
      )
    }
    return found
  }

  const rule = async (node: FilterRule): Promise<Expr> => {
    if (node.field === PARTNER_NAME) return partners.rule(node)
    const col = column(node.field)
    if (typeOf.get(node.field) === 'text') {
      // An empty text is no text to the reader.
      if (node.operator === 'isSet') return and(isNotNull(col), ne(col, ''))
      if (node.operator === 'isNotSet') return or(isNull(col), eq(col, ''))
    }
    const held = compile({ filters: [node] })!
    if (day?.legacy && node.field === day.key)
      return or(and(isNotNull(col), held), and(isNull(col), onInstant(node.operator, node.value)))
    // A document without a day is older than any.
    if (day && node.field === day.key && ['lt', 'lte'].includes(node.operator)) return or(isNull(col), held)
    // A document without the value does not have the refused one either.
    return NEGATED[node.operator] && node.operator !== 'isNotSet' ? or(isNull(col), held) : held
  }
  const filter = async (node: FilterNode): Promise<Expr> => {
    if (node.kind === 'rule') return rule(node)
    const children: Expr[] = []
    for (const child of node.children) children.push(await filter(child))
    return node.op === 'and' ? and(...children) : or(...children)
  }

  const everything = from(table).where(...list.where)
  let query: Query = everything
  const preset = compile({ presets: state.presets })
  if (preset) query = query.where(preset)
  const typed = text(state.q).trim()
  if (typed)
    query = query.where(
      or(compile({ q: typed })!, await partners.searched(typed), ...(await daysNamed(typed))),
    )
  for (const node of state.filters) query = query.where(await filter(node))

  const path = Array.isArray(args.path) ? args.path : []
  const levelOf = (index: number) => {
    const level = state.groupBy[index]
    if (!level || !list.groupable.includes(level.key)) throw new Error(`Invalid group in ${list.key}`)
    return level
  }
  for (const [index, value] of path.entries()) {
    const level = levelOf(index)
    if (level.key === PARTNER_NAME) {
      query = query.where(await partners.inGroup(value))
      continue
    }
    const col = column(level.key)
    query = query.where(
      value == null
        ? isNull(col)
        : level.interval
          ? bucketEq(col, level.interval, timezone, text(value))
          : eq(col, value),
    )
  }

  const parts = await partners.split(query)
  const read = async <T>(one: (part: Query) => Promise<T[]>): Promise<T[]> => {
    const found: T[] = []
    for (const part of parts) for (const row of await one(part)) found.push(row)
    return found
  }

  if (args.listMode === 'groups') {
    if (path.length >= state.groupBy.length) return []
    const level = levelOf(path.length)
    const offset = Math.max(0, Math.trunc(Number(args.cursor)) || 0)
    const limit = Math.min(Math.max(1, Math.trunc(Number(args.limit)) || MAX_GROUPS), MAX_GROUPS)
    if (level.key !== PARTNER_NAME) {
      const by = {
        col: column(level.key),
        ...(level.interval ? { interval: level.interval, timezone } : {}),
      }
      if (parts.length === 1)
        return ctx.db.group(
          query.groupBy(by).orderGroupsBy({ by: 'key', dir: 'asc' }).limit(limit).offset(offset),
        )
      const merged = new Map<unknown, GroupRow>()
      for (const group of await read((part) => ctx.db.group(part.groupBy(by)))) {
        const held = merged.get(group.key[0])
        merged.set(group.key[0], held ? { ...held, count: Number(held.count) + Number(group.count) } : group)
      }
      return [...merged.values()]
        .sort((left, right) => inOrder(left.key[0], right.key[0], naturally))
        .slice(offset, offset + limit)
    }
    // Partners of one name are one group, and groups read in the order of their names.
    const byId = await read((part) => ctx.db.group(part.groupBy({ col: table.partnerId! })))
    const names = await partners.names(
      byId.flatMap((group) => (group.key[0] == null ? [] : [String(group.key[0])])),
    )
    const counts = new Map<string | null, number>()
    for (const group of byId) {
      const name = names.get(text(group.key[0])) || null
      counts.set(name, (counts.get(name) ?? 0) + Number(group.count))
    }
    return [...counts]
      .sort(([left], [right]) => natural(text(left), text(right)))
      .slice(offset, offset + limit)
      .map(([name, count]) => ({ key: [name], count, aggregates: {} }))
  }

  const dated: AggregateSpec[] = day ? [{ fn: 'count', col: column(day.key), as: 'dated' }] : []
  const summary = {
    groups: list.totals
      ? await ctx.db.group(
          everything.groupBy(...list.totals.map((key) => ({ col: column(key) }))).aggregate(...dated),
        )
      : [],
  }
  const added = (counts: Iterable<unknown>) => [...counts].reduce<number>((sum, one) => sum + Number(one), 0)
  const counted = async () =>
    query === everything && list.totals
      ? added(summary.groups.map((group) => group.count))
      : added(await read(async (part) => [await ctx.db.count(part)]))
  const answer = async (total: number, rows: Row[]) => ({
    rows,
    total,
    pageSize: list.pageSize,
    isEmpty: total === 0 && (query === everything || (await ctx.db.count(everything)) === 0),
    summary,
  })
  if (args.listMode === 'count') return answer(await counted(), [])

  const limit = Math.min(Math.max(1, Math.trunc(Number(args.limit)) || list.pageSize), MAX_PAGE)
  const offset = Math.max(
    0,
    Math.trunc(args.cursor == null ? (Number(state.page) - 1) * list.pageSize : Number(args.cursor)) || 0,
  )
  const sorts = state.sort.filter((sort) => list.sortable.includes(sort.key))
  const undated = summary.groups.some((group) => Number(group.count) > Number(group.aggregates.dated))
  const sorted = new Set(sorts.map((sort) => sort.key))
  const order: Sorted[] = [
    ...sorts.map((sort) => ({
      col: column(sort.key),
      dir: sort.dir,
      civil: undated && sort.key === day?.key,
    })),
    // Unasked, a day without a legacy instant stays where the database puts it.
    ...list.order
      .filter((sort) => !sorted.has(sort.col.name))
      .map((sort) => ({ ...sort, civil: undated && !!day?.legacy && sort.col.name === day.key })),
  ]
  const shown = [...new Set([...list.columns, 'id', 'partnerId'])].map(column)
  /**
   * The keys to order in memory: of a searched list, whose partners were matched by name, of one several
   * queries share, and of one ordered by name. Numbers inside a name count as numbers ("PO/99990" before
   * "PO/100001"), which no query can ask for. The database orders and pages every other list.
   */
  const readKeys = (): Promise<Row[]> => {
    const instant = day?.legacy?.instant
    const cols = new Set([column('id'), ...order.map(({ col }) => col), ...(instant ? [instant] : [])])
    return read((part) => ctx.db.all(part.select(...cols)))
  }
  const inMemory = !!typed || parts.length > 1 || order.some(({ col }) => col.base === 'text')
  const keys = inMemory ? await readKeys() : null
  const days = !keys && order[0]?.civil ? await countDays(ctx, list, query) : undefined
  const total = keys ? keys.length : days ? added(days.values()) : await counted()
  const rows = keys
    ? await rowsOf(ctx, list, inTheirOrder(list, order, keys).slice(offset, offset + limit), shown)
    : await orderedPage(ctx, list, query, order, shown, offset, limit, days)
  const names = await partners.names([
    ...new Set(rows.flatMap((row) => (row.partnerId == null ? [] : [String(row.partnerId)]))),
  ])
  return answer(
    total,
    rows.map((row) => ({ ...row, partnerName: names.get(text(row.partnerId)) })),
  )
}

type Sorted = Order & {
  /** Read as the day the reader sees, which some documents hold only as an instant or not at all. */
  civil: boolean
}

const { compare: natural } = new Intl.Collator(undefined, { numeric: true })
const plain = (value: unknown): string => (value instanceof Date ? value.toISOString() : text(value))

/** The day the reader sees; a document without any is older than all. */
const civilDay = (list: DocumentPageSpec, row: Row): string => {
  const { key, legacy } = list.day!
  if (row[key] != null) return text(row[key])
  return legacy ? text(dateBucket(row[legacy.instant.name], 'day', legacy.timezone)) : ''
}

/** A missing value comes last, as the database puts it. */
const inOrder = <T>(left: T, right: T, compare: (left: T, right: T) => number): number =>
  left == null || right == null ? Number(left == null) - Number(right == null) : compare(left, right)

const naturally = (left: unknown, right: unknown): number => natural(text(left), text(right))

const byValue = (left: unknown, right: unknown): number =>
  typeof left === 'number' ? left - Number(right) : left! < right! ? -1 : Number(left! > right!)

/** `rows` in the order the reader asked for; what each is ordered by is worked out once. */
const inTheirOrder = (list: DocumentPageSpec, order: readonly Sorted[], rows: readonly Row[]): Row[] => {
  const sortValue = (row: Row, { col, civil }: Sorted): unknown => {
    if (civil) return civilDay(list, row)
    const value = row[col.name]
    return value == null ? null : col.base === 'decimal' ? Number(value) : plain(value)
  }
  const compared = order.map(({ col, dir }) => ({
    compare: col.base === 'text' ? naturally : byValue,
    sign: dir === 'desc' ? -1 : 1,
  }))
  return rows
    .map((row) => ({ row, values: order.map((sort) => sortValue(row, sort)) }))
    .sort((left, right) => {
      for (const [index, { compare, sign }] of compared.entries()) {
        const held = inOrder(left.values[index], right.values[index], compare)
        if (held) return held * sign
      }
      return 0
    })
    .map(({ row }) => row)
}

/** The documents of `keys`, in their order. */
const rowsOf = async (
  ctx: Ctx,
  list: DocumentPageSpec,
  keys: readonly Row[],
  shown: Col[],
): Promise<Row[]> => {
  const id = list.table.id!
  const ids = keys.map((row) => String(row.id))
  const rows = await ctx.db.all(
    from(list.table)
      .select(...shown)
      .where(inArray(id, ids)),
  )
  const byId = new Map(rows.map((row) => [String(row.id), row]))
  // One deleted since its key was read has no row.
  return ids.flatMap((key) => {
    const row = byId.get(key)
    return row ? [row] : []
  })
}

/**
 * The first and last value a page touches, and how many documents come before the first. Documents
 * `between` the two are all on the page.
 */
type Span = { start: number; first: Expr; between?: Expr; last?: Expr }

/** How many documents each day the reader sees holds; '' counts those without any. */
const countDays = async (ctx: Ctx, list: DocumentPageSpec, query: Query): Promise<Map<string, number>> => {
  const { key, legacy } = list.day!
  const col = list.table[key]!
  const counts = new Map<string, number>()
  const add = (group: GroupRow) => {
    const day = text(group.key[0])
    counts.set(day, (counts.get(day) ?? 0) + Number(group.count))
  }
  const stored = await ctx.db.group(query.groupBy({ col }))
  for (const group of stored) if (group.key[0] != null || !legacy) add(group)
  if (legacy && stored.some((group) => group.key[0] == null))
    for (const group of await ctx.db.group(
      query.where(isNull(col)).groupBy({ col: legacy.instant, interval: 'day', timezone: legacy.timezone }),
    ))
      add(group)
  return counts
}

const daySpan = (
  list: DocumentPageSpec,
  counts: ReadonlyMap<string, number>,
  dir: Order['dir'],
  offset: number,
  limit: number,
): Span | null => {
  const { key, legacy } = list.day!
  const col = list.table[key]!
  const days = [...counts.keys()].sort()
  if (dir === 'desc') days.reverse()

  const touched: string[] = []
  let start = 0
  let before = 0
  for (const day of days) {
    const after = before + counts.get(day)!
    if (after > offset && before < offset + limit) {
      if (!touched.length) start = before
      touched.push(day)
    }
    before = after
  }
  if (!touched.length) return null
  const on = (named: readonly string[]): Expr =>
    or(
      inArray(col, named.filter(Boolean)),
      legacy
        ? and(isNull(col), or(...named.map((day) => bucketEq(legacy.instant, 'day', legacy.timezone, day))))
        : named.includes('')
          ? isNull(col)
          : or(),
    )
  return {
    start,
    first: on(touched.slice(0, 1)),
    ...(touched.length > 2 ? { between: on(touched.slice(1, -1)) } : {}),
    ...(touched.length > 1 ? { last: on(touched.slice(-1)) } : {}),
  }
}

const valueSpan = async (
  ctx: Ctx,
  query: Query,
  { col, dir }: Sorted,
  offset: number,
  limit: number,
): Promise<Span | null> => {
  const [before, after] = dir === 'desc' ? [gt, lt] : [lt, gt]
  const values = await ctx.db.all(query.select(col).orderBy({ col, dir }).limit(limit).offset(offset))
  if (!values.length) return null
  const [first, last] = [values[0]![col.name], values.at(-1)![col.name]]
  const start = await ctx.db.count(query.where(before(col, first)))
  if (start === (await ctx.db.count(query.where(before(col, last))))) return { start, first: eq(col, first) }
  return {
    start,
    first: eq(col, first),
    between: and(after(col, first), before(col, last)),
    last: eq(col, last),
  }
}

/**
 * One page in the order the reader sees. The database orders by its columns; a day some documents hold
 * only as an instant is counted there day by day, so the page reads the documents of its own days.
 */
const orderedPage = async (
  ctx: Ctx,
  list: DocumentPageSpec,
  query: Query,
  order: readonly Sorted[],
  shown: Col[],
  offset: number,
  limit: number,
  days?: ReadonlyMap<string, number>,
): Promise<Row[]> => {
  const [first, ...rest] = order
  if (!first || !order.some(({ civil }) => civil))
    return ctx.db.all(
      query
        .select(...shown)
        .orderBy(...order.map(({ col, dir }) => ({ col, dir })))
        .limit(limit)
        .offset(offset),
    )
  const span = first.civil
    ? daySpan(list, days ?? (await countDays(ctx, list, query)), first.dir, offset, limit)
    : await valueSpan(ctx, query, first, offset, limit)
  if (!span) return []
  const page = (part: Expr, skip: number, size: number) =>
    orderedPage(ctx, list, query.where(part), rest, shown, skip, size)
  const rows = await page(span.first, offset - span.start, limit)
  // At most a page of documents, each of them shown.
  if (span.between)
    rows.push(...inTheirOrder(list, order, await ctx.db.all(query.select(...shown).where(span.between))))
  if (span.last) rows.push(...(await page(span.last, 0, limit - rows.length)))
  return rows
}
