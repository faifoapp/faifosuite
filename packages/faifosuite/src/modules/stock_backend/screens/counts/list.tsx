import { effect, type IslandController } from '@faifoapp/ketjs-view'
import { Badge, Button, FaifoTable, ListChrome, Menu, Notice, Stack, Text } from 'faifo-design'
import { IslandRegion, PoliteStatus } from '../../../../ui/client/island-markup.tsx'
import { createPagedCollectionStore } from '../../../../ui/client/paged-collection-store.ts'
import { loadAtRow } from '../../../../ui/client/row-return.ts'
import { createListSearch } from '../../../../ui/client/list-search.ts'
import { COUNTS_PATH, countHref, countQuery } from './shared.ts'
import type { CountAnswer, CountProps, CountQuery, CountRow } from './shared.ts'
import { numericAlign } from '../numeric-column.ts'
import { sameScope } from '../../../../ui/scope.ts'

/** Displayed column → the field the server sorts it by. */
const COLUMNS = [
  ['name', 'name'],
  ['warehouse', 'warehouse'],
  ['scopeText', null],
  ['dateText', 'date'],
  ['linesText', 'lines'],
  ['differingText', null],
  ['stateText', null],
] as const
const TONES: Record<string, 'neutral' | 'positive' | 'warning' | 'danger'> = {
  counting: 'neutral',
  review: 'warning',
  done: 'positive',
  cancel: 'danger',
}

function createBundle(props: CountProps) {
  const browser =
    typeof window === 'undefined'
      ? undefined
      : {
          href: () => location.href,
          online: () => navigator.onLine,
          fetch: window.fetch.bind(window),
          push: (href: string) => history.pushState(history.state, '', href),
          replace: (href: string) => history.replaceState(history.state, '', href),
        }
  const href = (q: CountQuery) =>
    countHref(q.href, { q: q.q || null, page: q.page > 1 ? String(q.page) : null })
  const range = (answer: CountAnswer) =>
    `${answer.total ? (answer.page - 1) * answer.query.pageSize + 1 : 0}–${Math.min(answer.total, answer.page * answer.query.pageSize)} / ${answer.total}`
  const store = createPagedCollectionStore<CountQuery, CountAnswer>({
    source: props.source,
    query: props.query,
    href,
    announce: range,
    browser,
    rows: '[data-count-results]',
  })
  const labels = props.labels
  const failed = () => ['failed', 'offline', 'denied'].includes(store.phase())
  /** Whether a link asks this list for another query, rather than leaving it. */
  const inList = (next: URL) => {
    const current = new URL(location.href)
    return (
      next.origin === current.origin &&
      next.pathname === COUNTS_PATH &&
      !['record', 'create', 'dialog'].some((key) => next.searchParams.has(key)) &&
      sameScope(next, current)
    )
  }
  const click = (event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest('#count-retry')) {
      event.preventDefault()
      store.retry()
      return
    }
    const link = target?.closest<HTMLAnchorElement>('a[href]')
    if (!link || link.target || link.hasAttribute('download')) return
    const next = new URL(link.href)
    if (!inList(next)) return
    event.preventDefault()
    store.navigate(countQuery(next))
  }
  const hold = (ctx: Parameters<NonNullable<IslandController['mount']>>[0]) => {
    const held = bundles.get(props.key)
    if (held) {
      held.refs++
      ctx.lifetime.addEventListener(
        'abort',
        () => {
          if (--held.refs === 0) {
            held.bundle.dispose()
            bundles.delete(props.key)
          }
        },
        { once: true },
      )
    }
    ;(ctx.root as unknown as HTMLElement).addEventListener('click', click, { signal: ctx.lifetime })
  }
  const search = createListSearch<CountQuery>({
    id: 'count-search',
    config: props.search,
    target: async (input, signal) => {
      const response = await fetch(
        '/_ket/fn/stock_backend.applySearchFilter' + new URL(props.source, location.href).search,
        {
          method: 'POST',
          credentials: 'same-origin',
          signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...input, listKey: 'stock.counts', returnTo: href(store.query()) }),
        },
      )
      const payload = await response.json()
      if (!response.ok || payload.ok === false) throw new Error(labels.loadError)
      return countQuery(new URL(payload.value?.href ?? payload.href, location.href))
    },
    go: store.navigate,
    stays: inList,
    blocks: store.blocks,
    asking: store.asking,
  })
  const warehouses = () => {
    const choices = store.value()?.warehouses ?? []
    if (!choices.length) return null
    const active = choices.find((choice) => choice.active)
    return Menu({
      id: 'count-warehouse',
      label: `${labels.warehouse}: ${active?.name ?? labels.allWarehouses}`,
      size: 'compact',
      selectionMode: 'single',
      items: choices.map((choice) => ({
        id: choice.id || 'all',
        label: choice.name,
        href: choice.href,
        checked: choice.active,
      })),
    })
  }
  const controls: IslandController = {
    view: () => (
      <IslandRegion marker="count-controls">
        {ListChrome({ query: search.view(), filterMenus: warehouses() })}
      </IslandRegion>
    ),
    mount: (ctx) => {
      hold(ctx)
      search.mount(ctx)
      const release = effect(() => {
        const answer = store.value()
        if (answer) search.follow(answer.search)
      })
      ctx.lifetime.addEventListener('abort', release, { once: true })
    },
    dispose: () => search.dispose(),
  }
  const results: IslandController = {
    view: () => {
      const answer = store.value()
      return (
        <IslandRegion marker="count-results" busy={store.phase() === 'loading'}>
          <Stack
            items={[
              failed() ? (
                <Notice
                  tone="danger"
                  title={
                    labels[
                      store.phase() === 'denied'
                        ? 'denied'
                        : store.phase() === 'offline'
                          ? 'offline'
                          : 'loadError'
                    ]
                  }
                  message=""
                  actions={<Button id="count-retry" label={labels.retry!} variant="secondary" />}
                />
              ) : null,
              failed() && !answer ? null : (
                <FaifoTable<CountRow>
                  columns={COLUMNS.map(([key, sort]) => ({
                    key,
                    label: labels[key]!,
                    priority:
                      key === 'name'
                        ? ('primary' as const)
                        : key === 'warehouse'
                          ? ('secondary' as const)
                          : undefined,
                    kind:
                      key === 'name'
                        ? ('identifier' as const)
                        : key === 'linesText' || key === 'differingText'
                          ? ('number' as const)
                          : key === 'dateText'
                            ? ('date' as const)
                            : key === 'stateText'
                              ? ('status' as const)
                              : ('text' as const),
                    ...numericAlign(key === 'linesText' || key === 'differingText' ? 'number' : undefined),
                    cell: (row: CountRow) =>
                      key === 'stateText' ? (
                        <Badge label={row.stateText} tone={TONES[row.state] ?? 'neutral'} />
                      ) : (
                        String(row[key] || '—')
                      ),
                    ...(sort && answer?.sorts[sort]
                      ? { sortHref: answer.sorts[sort]!.href, sortDirection: answer.sorts[sort]!.direction }
                      : {}),
                  }))}
                  rowHref={(row) => row.href}
                  rows={answer?.rows ?? []}
                  id={(row) => row.id}
                  responsive="stack"
                  busy={store.dimmed()}
                  loading={!answer && !failed() ? { rows: 8 } : undefined}
                  labels={{
                    ...labels,
                    ...(answer && !answer.isEmpty
                      ? { empty: labels.noMatches!, emptyHint: labels.noMatchesHint! }
                      : {}),
                  }}
                />
              ),
              <PoliteStatus>
                <Text visuallyHidden>{store.announcement()}</Text>
              </PoliteStatus>,
            ]}
          />
        </IslandRegion>
      )
    },
    mount: (ctx) => {
      hold(ctx)
      store.followHistory(ctx.lifetime, countQuery)
      window.addEventListener('online', () => store.retry(), { signal: ctx.lifetime })
      window.addEventListener('offline', () => store.retry(), { signal: ctx.lifetime })
      document.addEventListener(
        'faifo:records-changed',
        (event) => {
          const detail = (event as CustomEvent).detail
          if (!detail?.kind || String(detail.kind).startsWith('stock.')) {
            event.preventDefault()
            store.invalidate()
          }
        },
        { signal: ctx.lifetime },
      )
      loadAtRow(ctx.root as unknown as HTMLElement, ctx.lifetime, store.load)
    },
  }
  const footer: IslandController = {
    view: () => {
      const answer = store.value()
      return (
        <IslandRegion marker="count-footer">
          {answer && !failed()
            ? ListChrome({
                pager: {
                  label: labels.title!,
                  summary: range(answer),
                  previousHref: answer.previous,
                  nextHref: answer.next,
                  previousLabel: labels.previousPage!,
                  nextLabel: labels.nextPage!,
                },
              })
            : null}
        </IslandRegion>
      )
    },
    mount: hold,
  }
  return { controls, results, footer, dispose: () => store.dispose() }
}
const bundles = new Map<string, { bundle: ReturnType<typeof createBundle>; refs: number }>()
const bundle = (props: CountProps) => {
  if (typeof window === 'undefined') return createBundle(props)
  if (!bundles.has(props.key)) bundles.set(props.key, { bundle: createBundle(props), refs: 0 })
  return bundles.get(props.key)!.bundle
}
export const countControls = (props: CountProps) => bundle(props).controls
export const countResults = (props: CountProps) => bundle(props).results
export const countFooter = (props: CountProps) => bundle(props).footer
