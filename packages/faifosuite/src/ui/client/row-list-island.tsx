// A collection as three client islands over one paged read (design system: "Collections are
// client islands"): the query controls in the page's controls slot, the rows in its body and
// the pager in its footer, sharing one store. The read is a same-origin POST that takes the
// list's URL and answers `RowListAnswer` (modules/backend/row-list-read.ts builds one for a
// collection held in memory).
//
// The server renders the frame and the loading state; the first client render is the same
// markup, so hydration adopts it, and the results island then reads the first page. The query
// lives in the URL: following a facet, a sort header, a group toggle or the pager is a
// `pushState` and one read, never a page load. Typing narrows after a pause; the first pause
// pushes and later ones replace until Enter ends the run, so Back returns to the search shown
// before (`list-search.ts`, `typed-history.ts`). Back reads the URL and writes nothing. A row opens
// either a record modal over the list, which the shell's record runtime owns (a save there announces
// `faifo:records-changed` and the list reads itself again), or a page that returns to the row.
import { READS_ONLY } from '../drawn-company.ts'
import { batch, signal } from '@faifoapp/ketjs-view'
import type { IslandController, IslandProps, JSXChild } from '@faifoapp/ketjs-view'
import { createListCore, ListReadError } from './list-core.ts'
import { createListSearch } from './list-search.ts'
import { addressKey } from './paged-collection-store.ts'
import { softNavigate } from './soft-navigate.ts'
import { typedHistory } from './typed-history.ts'
import type { SearchSource } from './typed-history.ts'
import {
  BULK_CLEAR_COMMAND,
  ActionGroup,
  Button,
  EmptyState,
  FaifoTable,
  LinkButton,
  ListChrome,
  Menu,
  Notice,
  Stack,
  Text,
  createFaifoTableView,
  rememberRowAnchor,
  restoreRowAnchor,
  rowAnchorHref,
  takeRowAnchor,
} from 'faifo-design'
import type {
  FaifoTableColumn,
  FaifoTableLabels,
  FaifoTableRow,
  SearchFilterApplyInput,
  SearchFilterConfig,
} from 'faifo-design'
import type { RowListAnswer, RowListMenu } from '../../modules/backend/row-list-read.ts'
import { ketTableCellRenderers } from './ket-table-view.tsx'
import { IslandRegion, PoliteStatus } from './island-markup.tsx'
import { formatNumber } from '../number-format.ts'
import { SCOPE_KEYS, sameScopeValue } from '../scope.ts'

/**
 * A table column, and the field its header sorts by when the list sorts by it. An `optional` one stays
 * out of the table until the reader picks it in the columns menu or the answer names it for its query.
 */
export type RowListColumn = FaifoTableColumn & { sortKey?: string; optional?: boolean }

export type RowListLabels = FaifoTableLabels & {
  /** "{from}–{to} / {total}", beside the pager. */
  range: string
  pages: string
  previous: string
  next: string
  /** "{from}–{to} of {total} roles", read out after each change. */
  announce: string
  announceNone: string
  failed: string
  offline: string
  retryHint: string
  deniedTitle: string
  deniedMessage: string
  noMatch: string
  /** "Nothing matches “{q}”", when the reader searched. */
  noMatchQuery: string
  noMatchHint: string
  clearFilters: string
  /** "{column}, sort ascending": what following a header does. */
  sortAsc: string
  sortDesc: string
  create?: string
  columns?: string
}

/** The list's query controls: the shared search bar, or a search field with one choice of facets. */
export type RowListControls =
  | { kind: 'bar'; config: SearchFilterConfig }
  | {
      kind: 'search'
      label: string
      placeholder: string
      submitLabel: string
      /** One choice over one URL parameter (`null` is the default, which the URL omits), each with its count. */
      facets?: {
        param: string
        label: string
        options: Array<{ id: string; value: string | null; label: string }>
      }
    }

/**
 * A link beside the list's title. It follows the list's query as the reader changes it: `over` opens
 * something on the list's own URL (`null` drops a parameter), `page` leaves for a page that comes back
 * to the list through `returnTo`.
 */
export type RowListHeaderLink = { label: string; variant?: 'primary' | 'secondary' } & (
  | { over: Record<string, string | null> }
  | { page: string }
)

export type RowListProps = IslandProps & {
  /** Where a page is read: a same-origin POST of `{ href }` answering `{ ok, value: RowListAnswer }`. */
  read: string
  /** The list's URL as the server rendered it. */
  href: string
  /** The permission-checked page already rendered in the document. */
  initial?: RowListAnswer
  /** Document attribute set once the client navigation handler can open these rows. */
  rowLinkReadyAttribute?: string
  /** Names the islands' regions (`data-<marker>`, `-controls`, `-footer`) and their element ids. */
  marker: string
  lang: string
  columns: RowListColumn[]
  labels: RowListLabels
  controls: RowListControls
  /**
   * What a row opens: a record modal over the list (`?record=<record>:<id>`), or a page
   * (`path` with `{id}`) whose way back is this list, at that row, under `returnPath`. `idField`
   * names the row's field that holds the page's id when several rows open the same page. `none` is
   * for a collection whose rows have nothing more to show.
   */
  open:
    | { kind: 'record'; record: string; tab?: string | null }
    | { kind: 'page'; path: string; idField?: string; returnPath?: string | null }
    | { kind: 'none' }
  /** What the empty list offers to create, under `labels.create`; without it, the primary header link. */
  createHref?: string | null
  headerLinks?: RowListHeaderLink[]
  /** Offer a menu that shows or hides the columns after the first (`?columns=`). */
  chooseColumns?: boolean
  /**
   * Parameters that name the list rather than its query; a URL that changes one is another page. The
   * scope (`SCOPE_KEYS`) always does, so only the list's own are named here.
   */
  pin?: string[]
  /** Scope parameters this list offers as a filter: a URL that changes one is still this list. */
  scopeFilters?: string[]
  /**
   * What the shown rows, their headers and the pager do is held from the moment a query is chosen until
   * its rows are here: they answer another query. The controls and the retry button keep working. A list
   * whose rows must stay open meanwhile says why here.
   */
  openWhileStale?: string
  /**
   * Rows are checked into the server-rendered bulk form `formId` (`ListPage` `selection`), which posts
   * natively. The check marks live in the store, so a re-render keeps them and a new page clears them;
   * the form's `returnTo` follows the list's URL.
   */
  selection?: { formId: string; fieldName?: string } | null
}

/**
 * Fired on the document whenever what a list shows changes, for a part of the page outside the list
 * that follows its query. `detail` is a `RowListShown`.
 */
export const ROW_LIST_SHOWN_EVENT = 'faifo:list-shown'

/**
 * `current`: the answer is the one to the query in force. `stale`: it answers an earlier query, while
 * the next one is read or after that read failed; nothing may be sent for it. `denied`: the reader may
 * not see the list any more, so nothing taken from an earlier answer may stay on screen. `dropped`: the
 * session works in another company, whose rows are still being read; the same holds.
 */
export type RowListShown =
  | { marker: string; state: 'current' | 'stale'; answer: RowListAnswer }
  | { marker: string; state: 'denied' | 'dropped'; answer: null }

/** The islands' identity: a new read or URL from the shell is a new list. */
export const ROW_LIST_KEY = ['read', 'href']

/** The props each island declares (`defineIsland`). */
export const ROW_LIST_PROPS = {
  read: 'text',
  href: 'text',
  initial: 'json?',
  rowLinkReadyAttribute: 'text?',
  marker: 'text',
  lang: 'text',
  columns: 'json',
  labels: 'json',
  controls: 'json',
  open: 'json',
  createHref: 'text?',
  headerLinks: 'json?',
  chooseColumns: 'bool?',
  pin: 'json?',
  scopeFilters: 'json?',
  openWhileStale: 'text?',
  selection: 'json?',
} as const

const TYPING_PAUSE = 250
const LOADING_ROWS = 6

const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/gu, (match, key: string) => (key in values ? String(values[key]) : match))

const urlOf = (href: string): URL => new URL(href, 'https://list.invalid')
const pathOf = (url: URL): string => `${url.pathname}${url.search}`

/** The list's own URL: what it lists, less a record or dialog opened over it. */
const listHrefOf = (url: URL): string => {
  const list = new URL(url)
  for (const key of ['record', 'tab', 'dialog', 'dialogId']) list.searchParams.delete(key)
  return pathOf(list)
}

/** The list's URL with these parameters changed; `null` removes one. A new query starts on page 1. */
export const rowListHref = (href: string, changes: Record<string, string | null>): string => {
  const url = urlOf(href)
  for (const [key, value] of Object.entries(changes))
    if (value === null || value === '') url.searchParams.delete(key)
    else url.searchParams.set(key, value)
  if (!('page' in changes)) url.searchParams.delete('page')
  return pathOf(url)
}

/** Where a header link leads while the list shows `href`. */
const headerLinkHref = (href: string, link: RowListHeaderLink): string => {
  const url = urlOf('page' in link ? link.page : href)
  for (const [key, value] of Object.entries('page' in link ? { returnTo: href } : link.over))
    if (value === null) url.searchParams.delete(key)
    else url.searchParams.set(key, value)
  return pathOf(url)
}

/**
 * The list's URL for what the bar holds, spelled as the server reads it. A list whose bar names no apply
 * function offers presets, groups and text only, and a query is a link its own readers may follow, so it
 * needs no permission beyond the list's.
 */
export const rowListBarHref = (href: string, input: SearchFilterApplyInput): string => {
  const url = urlOf(href)
  for (const key of ['q', 'preset', 'filter', 'group', 'archived', 'favorite', 'page', 'open', 'groupPage'])
    url.searchParams.delete(key)
  const typed = input.query.trim()
  if (typed) url.searchParams.set('q', typed)
  for (const id of input.filters)
    if (id === 'archived') url.searchParams.set('archived', '1')
    else if (id.startsWith('preset:')) url.searchParams.append('preset', id.slice('preset:'.length))
  for (const id of input.groupBy) url.searchParams.append('group', id)
  return pathOf(url)
}

const readPage = async (path: string, href: string, signal: AbortSignal): Promise<RowListAnswer> => {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', accept: 'application/json', ...READS_ONLY },
    body: JSON.stringify({ href }),
    signal,
  })
  const payload = (await response.json().catch(() => ({}))) as {
    ok?: boolean
    value?: RowListAnswer
  }
  if (!response.ok || payload.ok === false || !payload.value) throw new ListReadError(response.status)
  return payload.value
}

const callFunction = async <T,>(name: string, input: unknown, signal: AbortSignal): Promise<T> => {
  const response = await fetch(`/_ket/fn/${encodeURIComponent(name)}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })
  const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; value?: T }
  if (!response.ok || payload.ok === false) throw new ListReadError(response.status)
  return (payload.value ?? payload) as T
}

const createRowListStore = (props: RowListProps, release: () => void) => {
  const labels = props.labels
  const served = urlOf(props.href)
  const pinned = [...SCOPE_KEYS.filter((key) => !props.scopeFilters?.includes(key)), ...(props.pin ?? [])]
  const number = (value: number | string) => formatNumber(props.lang, value, 3)
  const barId = `${props.marker}-filter`
  const searchId = `${props.marker}-search`
  const retryId = `${props.marker}-retry`

  const href = signal(props.href)
  const rowLinksReady = signal(!props.rowLinkReadyAttribute)
  const currentRow = signal<string | undefined>(undefined)
  const checked = signal<readonly string[]>([])
  let checkedAnchor: string | null = null
  let lifetime: AbortSignal | undefined
  let rowsRoot: HTMLElement | undefined
  let controlsRoot: HTMLElement | undefined
  let anchor: ReturnType<typeof takeRowAnchor> = null
  /** The run of typing in a plain search field; a bar keeps its own. */
  const typed = typedHistory()

  /** Whether a URL is this list, with some query, rather than another page or a record over it. */
  const isList = (url: URL): boolean =>
    url.pathname === served.pathname &&
    !url.searchParams.has('record') &&
    pinned.every((key) => sameScopeValue(url, served, key))

  /** Whether something else has the address now, a record over the list or another page: a search must not take it back. */
  const left = (): boolean => !isList(new URL(location.href))

  const core = createListCore<RowListAnswer>({
    key: href,
    load: (signal) => readPage(props.read, href(), signal),
    initial: props.initial,
    // The rows, their headers and the pager.
    rows: props.openWhileStale
      ? { openWhileStale: props.openWhileStale }
      : `[data-${props.marker}], [data-${props.marker}-footer]`,
    denied: [403],
    left: () => {
      clearChecked()
      document.dispatchEvent(
        new CustomEvent<RowListShown>(ROW_LIST_SHOWN_EVENT, {
          detail: { marker: props.marker, state: 'dropped', answer: null },
        }),
      )
    },
    began: (kept) => {
      announceShown()
      // The bar says what the rows answer, also when reading them again fails.
      if (kept?.search) bar?.follow(kept.search)
    },
    settle: (answer, replaces) => {
      const asked = href()
      // A page past the end comes back clamped; the URL says so without a new entry.
      if (answer.href !== asked && answer.page !== (Number(urlOf(asked).searchParams.get('page')) || 1)) {
        // An address the reader has moved on to, another scope of this path included, is not this list's.
        if (!left()) history.replaceState(history.state, '', `${answer.href}${location.hash}`)
        href.set(answer.href)
      }
      // A new read replaces the page, and the rows checked on the last one with it.
      if (replaces !== answer) clearChecked()
    },
    shown: (answer) => {
      announceShown()
      followForm()
      if (answer.search) bar?.follow(answer.search)
      if (anchor && rowsRoot)
        requestAnimationFrame(() => {
          if (anchor && rowsRoot) restoreRowAnchor(rowsRoot, anchor)
          anchor = null
        })
    },
    failed: () => {
      if (phase() === 'denied') clearChecked()
      announceShown()
    },
  })
  const { answer: result, phase, dimmed, stale, outdated, blocks } = core
  const load = () => core.read()

  const bar =
    props.controls.kind === 'bar'
      ? createListSearch<string>({
          id: barId,
          config: props.controls.config,
          target: (input, signal) => {
            const manager = props.controls.kind === 'bar' ? props.controls.config.manager : undefined
            if (!manager?.applyFunction) return rowListBarHref(href(), input)
            return callFunction<{ href: string }>(
              manager.applyFunction,
              { ...input, ...(manager.applyInput ?? {}), returnTo: href() },
              signal,
            ).then((answer) => answer.href)
          },
          // The address already shown gets no second entry, or Back would seem to do nothing.
          go: (next, history) => {
            const added = history === 'push' && addressKey(next) !== addressKey(location.href)
            navigate(next, added ? 'push' : 'replace')
            return added
          },
          stays: isList,
          blocks,
          asking: (change) => {
            core.ask(change)
            if (!lifetime?.aborted) announceShown()
          },
        })
      : null

  /** Ends the search field's typing pause; false when none is running. */
  let dropTyping = (): boolean => false
  /** The reader moved on, by Back or a link, from what the search field was about to ask. */
  const dropSearch = () => {
    typed.end()
    if (dropTyping()) showQuery()
  }

  const bulkForm = (): HTMLFormElement | null =>
    props.selection && typeof document.getElementById === 'function'
      ? (document.getElementById(props.selection.formId) as HTMLFormElement | null)
      : null

  /** Uncheck every row, the boxes the reader toggled included, and let the bulk bar recount. */
  const clearChecked = () => {
    if (!props.selection) return
    checked.set([])
    checkedAnchor = null
    if (!rowsRoot) return
    for (const box of rowsRoot.querySelectorAll<HTMLInputElement>(
      '[data-ui="ft-row-select"], [data-ui="ft-select-all"]',
    ))
      box.checked = false
    const root = rowsRoot
    queueMicrotask(() => root.dispatchEvent(new Event('change', { bubbles: true })))
  }

  /** The bulk form returns to the list as it is now, not as the server first rendered it. */
  const followForm = () => {
    const field = bulkForm()?.elements.namedItem('returnTo') as HTMLInputElement | null | undefined
    if (field && 'value' in field) field.value = href()
  }

  const announceShown = () => {
    const marker = props.marker
    const answer = result()
    if (phase() !== 'denied' && !answer) return
    const detail: RowListShown =
      phase() === 'denied' || !answer
        ? { marker, state: 'denied', answer: null }
        : { marker, state: outdated() ? 'stale' : 'current', answer }
    document.dispatchEvent(new CustomEvent<RowListShown>(ROW_LIST_SHOWN_EVENT, { detail }))
  }

  /**
   * The search field shows the query in force. A render sets its attribute, which no longer moves the
   * text once the reader has typed; a query that came from a link or from Back puts it in the field.
   */
  const showQuery = () => {
    if (props.controls.kind !== 'search' || typeof document.getElementById !== 'function') return
    const field = document.getElementById(searchId) as HTMLInputElement | null
    const q = urlOf(href()).searchParams.get('q') ?? ''
    if (field && field.value.trim() !== q) field.value = q
  }

  const navigate = (next: string, mode: 'push' | 'replace' = 'push') => {
    if (!isList(urlOf(next))) {
      softNavigate(next)
      return
    }
    batch(() => {
      currentRow.set(undefined)
      href.set(next)
    })
    anchor = null
    if (mode === 'replace') history.replaceState(history.state, '', next)
    else history.pushState(null, '', next)
    showQuery()
    void load()
  }

  /** A query from the search field: a run of typing is one entry, and submitting it ends the run. */
  const search = (q: string, source: SearchSource) => {
    const move = typed.ask({ filters: [], groupBy: [], customFilters: [], favoriteId: null }, source)
    if (q === (urlOf(href()).searchParams.get('q') ?? '')) return
    if (left()) return showQuery()
    move((history) => {
      navigate(rowListHref(href(), { q: q || null }), history)
      return history === 'push'
    })
  }

  /** What following a row's link opens. */
  const rowHref = (row: FaifoTableRow): string => {
    const id = String(row.id)
    if (props.open.kind === 'none') return href()
    if (props.open.kind === 'record') {
      const url = urlOf(href())
      url.searchParams.set('record', `${props.open.record}:${id}`)
      if (props.open.tab) url.searchParams.set('tab', props.open.tab)
      else url.searchParams.delete('tab')
      url.searchParams.delete('dialog')
      return pathOf(url)
    }
    const page = urlOf(
      props.open.path.replace('{id}', encodeURIComponent(String(row[props.open.idField ?? 'id'] ?? id))),
    )
    const back = urlOf(href())
    const returnTo = `${props.open.returnPath ?? back.pathname}${back.search}`
    // The page's way back names this row, so the list returns to it.
    page.searchParams.set('returnTo', rowAnchorHref(returnTo, id))
    return pathOf(page)
  }

  // The columns after the first may be hidden: `?columns=` names the ones shown, else the answer may
  // name the ones its query calls for, else every column that is not optional.
  const shownColumns = (): RowListColumn[] => {
    const asked = props.chooseColumns ? urlOf(href()).searchParams.get('columns') : null
    const named = asked === null ? result()?.columns : asked.split(',').filter(Boolean)
    if (!named) return props.columns.filter((column) => !column.optional)
    const keep = new Set(named)
    return props.columns.filter((column, index) => index === 0 || keep.has(column.key))
  }

  const columnsMenu = (): JSXChild => {
    if (!props.chooseColumns || !labels.columns) return null
    const shown = new Set(shownColumns().map((column) => column.key))
    return Menu({
      id: `${props.marker}-columns`,
      label: labels.columns,
      size: 'compact',
      selectionMode: 'multiple',
      items: props.columns.slice(1).map((column) => {
        const next = new Set(shown)
        if (next.has(column.key)) next.delete(column.key)
        else next.add(column.key)
        return {
          id: column.key,
          label: column.label,
          checked: shown.has(column.key),
          href: rowListHref(href(), {
            columns: props.columns
              .filter((item) => next.has(item.key))
              .map((item) => item.key)
              .join(','),
            page: urlOf(href()).searchParams.get('page'),
          }),
        }
      }),
    })
  }

  /** The choices the read offers over its own parameters (a company, a role); one may be chosen. */
  const menus = (answer: RowListAnswer | null): JSXChild[] =>
    (answer?.menus ?? []).map((menu: RowListMenu) => {
      const chosen = menu.items.find((item) => item.active)
      return Menu({
        id: `${props.marker}-menu-${menu.id}`,
        label: chosen ? `${menu.label}: ${chosen.label}` : menu.label,
        size: 'compact',
        selectionMode: 'single',
        items: menu.items.map((item) => ({
          id: item.id,
          label: item.label,
          checked: item.active,
          href: item.href,
        })),
      })
    })

  const tableColumns = (answer: RowListAnswer | null): FaifoTableColumn[] =>
    shownColumns().map(({ sortKey, optional: _optional, ...column }) => {
      const link = sortKey ? answer?.sort[sortKey] : undefined
      if (!link) return column
      const sorted = answer?.sorted
      const direction = sorted && sorted.key === sortKey ? sorted.dir : null
      // The header's name says what following it does.
      return {
        ...column,
        sortHref: link,
        sortDirection: direction,
        sortLabel: fill(direction === 'asc' ? labels.sortDesc : labels.sortAsc, { column: column.label }),
      }
    })

  const table = (answer: RowListAnswer | null): JSXChild => {
    if (!answer)
      return FaifoTable<FaifoTableRow>({
        columns: tableColumns(null).map(({ format: _format, ...column }) => ({ ...column, cell: () => '' })),
        rows: [],
        id: (row) => String(row.id),
        loading: { rows: LOADING_ROWS },
        responsive: 'stack',
        labels,
      })
    return createFaifoTableView(
      {
        id: `${props.marker}-table`,
        config: {
          columns: tableColumns(answer),
          rows: answer.rows,
          total: answer.total,
          idField: 'id',
          locale: props.lang === 'en' ? 'en' : 'vi',
          groupBy: answer.groups ? ['group'] : [],
          ...(answer.groups ? { groups: answer.groups } : {}),
          pager: false,
          labels,
          ...(props.selection ? { selection: props.selection } : {}),
        },
      },
      ketTableCellRenderers,
      {
        ...(rowLinksReady() && props.open.kind !== 'none' ? { rowHref } : {}),
        busy: dimmed() || (stale() && phase() !== 'loading'),
        currentRow: currentRow() ?? null,
        responsive: 'stack',
        ...(props.selection
          ? {
              selectionState: {
                ids: checked(),
                anchor: checkedAnchor,
                onChange: (ids: string[], anchor: string | null) => {
                  // A box answers its own click even when the click is prevented.
                  if (stale()) return
                  checkedAnchor = anchor
                  checked.set(ids)
                },
              },
            }
          : {}),
      },
    ).view()
  }

  /** Where an empty list creates its first record: its own link, or the main one beside the title. */
  const firstHref = (): string | null => {
    if (props.createHref) return props.createHref
    const main = props.headerLinks?.find((link) => link.variant === 'primary')
    return main ? headerLinkHref(href(), main) : null
  }

  const empty = (answer: RowListAnswer): JSXChild => {
    const create = answer.isEmpty && labels.create ? firstHref() : null
    return answer.isEmpty
      ? EmptyState({
          visual: 'start',
          title: labels.empty,
          message: labels.emptyHint,
          actions:
            create && labels.create
              ? LinkButton({ label: labels.create, href: create, variant: 'primary' })
              : undefined,
        })
      : EmptyState({
          visual: 'search',
          title: labels.noMatch,
          message: answer.query.q ? fill(labels.noMatchQuery, { q: answer.query.q }) : labels.noMatchHint,
          actions: LinkButton({ label: labels.clearFilters, href: answer.clear, variant: 'secondary' }),
        })
  }

  const failure = (): JSXChild => {
    const kind = phase()
    // A refused read says so in the list's place, not in a notice above it.
    if (kind !== 'failed' && kind !== 'offline') return null
    return Notice({
      tone: kind === 'failed' ? 'danger' : 'warning',
      title: kind === 'failed' ? labels.failed : labels.offline,
      message: labels.retryHint,
      actions: Button({ label: labels.retry, type: 'button', variant: 'secondary', id: retryId }),
    })
  }

  const range = (answer: RowListAnswer) => {
    const from = answer.total ? (answer.page - 1) * answer.pageSize + 1 : 0
    const to = answer.groups ? answer.total : Math.min(answer.page * answer.pageSize, answer.total)
    return { from: number(from), to: number(to), total: number(answer.total) }
  }

  const announcement = (answer: RowListAnswer | null): string => {
    if (!answer || phase() !== 'ready') return ''
    return answer.total ? fill(labels.announce, range(answer)) : labels.announceNone
  }

  const facets = (answer: RowListAnswer | null) => {
    if (props.controls.kind !== 'search' || !props.controls.facets) return undefined
    const { param, options } = props.controls.facets
    const current = urlOf(href()).searchParams.get(param)
    // After a failure the figures are not known; a stale count would read as current.
    const counted = answer && (phase() === 'ready' || phase() === 'loading') ? answer.counts : null
    return options.map((option) => ({
      id: option.id,
      label: option.label,
      href: rowListHref(href(), { [param]: option.value }),
      active: (current ?? null) === option.value,
      ...(counted && option.id in counted ? { count: counted[option.id] } : {}),
    }))
  }

  /** Every link in the list stays in it; a row's link leaves for its page and is remembered. */
  const onClick = (event: Event) => {
    // A click the core holds is on rows, headers or a pager of the query before.
    if (event.defaultPrevented) return
    const target = event.target as Element
    if (target.closest(`#${retryId}`)) {
      event.preventDefault()
      void load()
      return
    }
    const link = target.closest<HTMLAnchorElement>('a[href]')
    const mouse = event as MouseEvent
    if (!link || mouse.metaKey || mouse.ctrlKey || mouse.shiftKey || mouse.altKey || mouse.button !== 0)
      return
    const next = new URL(link.href, location.href)
    if (next.origin !== location.origin) return
    if (!isList(next)) {
      // A page opened from a row comes back to that row.
      if (props.open.kind === 'page' && link.closest('[data-ui="ft-row"]')) rememberRowAnchor(link)
      return
    }
    // preventDefault alone keeps the shell from following the link; the click still
    // bubbles so the document closes an open filter popover or menu.
    event.preventDefault()
    dropSearch()
    navigate(pathOf(next))
  }

  const controls: IslandController = {
    view: () => {
      const url = urlOf(href())
      const answer = phase() === 'denied' ? null : result()
      if (props.controls.kind === 'bar')
        return (
          <IslandRegion marker={`${props.marker}-controls`}>
            {ListChrome({ query: bar!.view(), filterMenus: <>{[...menus(answer), columnsMenu()]}</> })}
          </IslandRegion>
        )
      const pinnedHidden = Object.fromEntries(
        [...url.searchParams].filter(([key]) => key !== 'q' && key !== 'page'),
      )
      return (
        <IslandRegion marker={`${props.marker}-controls`}>
          {ListChrome({
            search: {
              id: searchId,
              action: served.pathname,
              name: 'q',
              value: url.searchParams.get('q') ?? '',
              label: props.controls.label,
              placeholder: props.controls.placeholder,
              submitLabel: props.controls.submitLabel,
              hidden: pinnedHidden,
            },
            ...(props.controls.facets
              ? { filtersLabel: props.controls.facets.label, facets: facets(answer) }
              : {}),
            filterMenus: <>{[...menus(answer), columnsMenu()]}</>,
          })}
        </IslandRegion>
      )
    },
    mount: (context) => {
      const element = context.root as unknown as HTMLElement
      controlsRoot = element
      bar?.mount(context)
      element.addEventListener('click', onClick, { signal: context.lifetime })
      if (props.controls.kind !== 'search') return
      // Typing narrows after a pause; the text stays in the field, the URL follows it.
      let pause: ReturnType<typeof setTimeout> | undefined
      dropTyping = () => {
        const running = pause !== undefined
        clearTimeout(pause)
        pause = undefined
        return running
      }
      context.lifetime.addEventListener('abort', dropTyping)
      element.addEventListener(
        'input',
        (event) => {
          const field = event.target as HTMLInputElement
          if (field.id !== searchId) return
          clearTimeout(pause)
          pause = setTimeout(() => {
            pause = undefined
            search(field.value.trim(), 'typing')
          }, TYPING_PAUSE)
        },
        { signal: context.lifetime },
      )
      element.addEventListener(
        'submit',
        (event) => {
          const form = event.target as HTMLFormElement
          const field = form.querySelector<HTMLInputElement>(`#${searchId}`)
          if (!field) return
          event.preventDefault()
          dropTyping()
          search(field.value.trim(), 'submit')
        },
        { signal: context.lifetime },
      )
    },
    dispose: () => bar?.dispose(),
  }

  const results: IslandController = {
    view: () => {
      const answer = phase() === 'denied' ? null : result()
      return (
        <IslandRegion marker={props.marker} busy={phase() === 'loading' || stale()}>
          {Stack({
            items: [
              failure(),
              phase() === 'denied'
                ? EmptyState({ visual: 'locked', title: labels.deniedTitle, message: labels.deniedMessage })
                : !answer && phase() !== 'loading'
                  ? null
                  : answer && !answer.total
                    ? empty(answer)
                    : table(answer),
            ].filter(Boolean),
          })}
          <PoliteStatus>{Text({ children: announcement(answer), visuallyHidden: true })}</PoliteStatus>
        </IslandRegion>
      )
    },
    mount: (context) => {
      const active = context.lifetime
      lifetime = active
      rowsRoot = context.root as unknown as HTMLElement
      const readyAttribute = props.rowLinkReadyAttribute
      if (readyAttribute) {
        const documentRoot = document.documentElement
        const updateRowLinks = () => rowLinksReady.set(documentRoot.hasAttribute(readyAttribute))
        const observer = new MutationObserver(updateRowLinks)
        observer.observe(documentRoot, { attributes: true, attributeFilter: [readyAttribute] })
        active.addEventListener('abort', () => observer.disconnect(), { once: true })
        updateRowLinks()
      }
      // The shell mounts a page's islands before it moves the address there: until it does, the list is
      // the one the server rendered, and the address (with any row it returns to) is the page being left.
      const here = new URL(location.href)
      const arrived = isList(here)
      anchor = props.open.kind === 'page' && arrived ? takeRowAnchor() : null
      currentRow.set(anchor?.id)
      href.set(arrived ? listHrefOf(here) : props.href)
      rowsRoot.addEventListener('click', onClick, { signal: active })
      core.hold(active)
      // A record opens over this list, from a row or a link beside the title, and another page takes a
      // moment to replace it: a search about to be asked must not bring the list back over either. A
      // click for a new tab or a file leaves the reader here. The search bar hears these links itself.
      if (props.controls.kind === 'search')
        window.addEventListener(
          'click',
          (event) => {
            const target = event.target as Element
            if (blocks(target) || controlsRoot?.contains(target)) return
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
            const link = target.closest<HTMLAnchorElement>('a[href]')
            if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return
            const next = new URL(link.href, location.href)
            const inPage = next.hash && pathOf(next) === pathOf(new URL(location.href))
            if (next.origin === location.origin && !inPage) dropSearch()
          },
          { signal: active, capture: true },
        )
      // "Clear selection" in the bulk bar is a command to the form these rows are checked into.
      if (props.selection) {
        const formId = props.selection.formId
        document.addEventListener(
          'click',
          (event) => {
            const target = event.target as Element | null
            const command = typeof target?.closest === 'function' ? target.closest('button') : null
            if (command?.name === BULK_CLEAR_COMMAND && command.getAttribute('form') === formId)
              clearChecked()
          },
          { signal: active },
        )
        // The checked rows belong to the query being replaced, so nothing is posted for them.
        document.addEventListener(
          'submit',
          (event) => {
            if (!stale() || (event.target as Element | null)?.id !== formId) return
            event.preventDefault()
            event.stopImmediatePropagation()
          },
          { signal: active, capture: true },
        )
      }
      document.addEventListener(
        'ket:popstate',
        (event) => {
          const next = new URL(location.href)
          dropSearch()
          // A record over the list, or another page, is the shell's to open.
          if (!isList(next)) return
          event.preventDefault()
          // Back from a record lands on the query already shown, or already being read after a save.
          const asked = listHrefOf(next)
          if (asked === href() && (phase() === 'ready' || phase() === 'loading')) return
          href.set(asked)
          showQuery()
          void load()
        },
        { signal: active },
      )
      window.addEventListener(
        'online',
        () => {
          if (phase() === 'offline') void load()
        },
        { signal: active },
      )
      // A saved record: the list reads itself again, so the shell need not re-fetch the page.
      document.addEventListener(
        'faifo:records-changed',
        (event) => {
          event.preventDefault()
          core.forget()
          void load()
        },
        { signal: active },
      )
      if (href() === props.href) core.keepInitial()
      void load()
    },
    dispose: () => {
      core.dispose()
      release()
    },
  }

  const footer: IslandController = {
    view: () => {
      const answer = phase() === 'denied' ? null : result()
      const pager = answer?.groups
        ? answer.groupPager
        : answer && answer.pages > 1
          ? { label: fill(labels.range, range(answer)), previous: answer.previous, next: answer.next }
          : null
      return (
        <IslandRegion marker={`${props.marker}-footer`}>
          {answer?.summary ? <Text>{answer.summary}</Text> : null}
          {pager
            ? ListChrome({
                pager: {
                  label: labels.pages,
                  summary: pager.label,
                  previousHref: pager.previous,
                  nextHref: pager.next,
                  previousLabel: labels.previous,
                  nextLabel: labels.next,
                },
              })
            : null}
        </IslandRegion>
      )
    },
    mount: (context) => {
      ;(context.root as unknown as HTMLElement).addEventListener('click', onClick, {
        signal: context.lifetime,
      })
    },
  }

  // No click handler: each link opens something the list does not answer itself.
  const header: IslandController = {
    view: () => (
      <ActionGroup
        actions={(props.headerLinks ?? []).map((link) => (
          <LinkButton label={link.label} href={headerLinkHref(href(), link)} variant={link.variant} />
        ))}
      />
    ),
  }

  return { header, controls, results, footer }
}

type RowListStore = ReturnType<typeof createRowListStore>

// The server renders each island once per request; the browser shares one store between
// the three islands of a list, keyed as the islands are (ROW_LIST_KEY).
const stores = new Map<string, RowListStore>()
const storeOf = (props: RowListProps): RowListStore => {
  // A frame drawn before its page answers has nowhere to read: nothing mounts it or shares its store.
  if (typeof document === 'undefined' || !props.read) return createRowListStore(props, () => {})
  const key = `${props.read}\n${props.href}`
  const known = stores.get(key)
  if (known) return known
  const made: RowListStore = createRowListStore(props, () => {
    if (stores.get(key) === made) stores.delete(key)
  })
  stores.set(key, made)
  return made
}

/** The links beside the title, in the page's header actions. */
export const rowListHeader = (props: RowListProps): IslandController => storeOf(props).header
/** The list's query controls, in the page's controls slot. */
export const rowListControls = (props: RowListProps): IslandController => storeOf(props).controls
/** The list's rows and their states, in the page's body. */
export const rowList = (props: RowListProps): IslandController => storeOf(props).results
/** The list's pager, in the page's footer. */
export const rowListFooter = (props: RowListProps): IslandController => storeOf(props).footer
