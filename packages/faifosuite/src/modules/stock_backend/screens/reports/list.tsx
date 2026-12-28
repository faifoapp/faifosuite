import { effect, type IslandController } from '@faifoapp/ketjs-view'
import { Button, FaifoTable, ListChrome, Menu, Notice, Stack, Text } from 'faifo-design'
import { IslandRegion, PoliteStatus } from '../../../../ui/client/island-markup.tsx'
import { createPagedCollectionStore } from '../../../../ui/client/paged-collection-store.ts'
import { loadAtRow } from '../../../../ui/client/row-return.ts'
import { createListSearch } from '../../../../ui/client/list-search.ts'
import { STOCK_REPORTS, reportHref, reportQuery } from './shared.ts'
import type { ReportAnswer, ReportProps, ReportQuery, ReportRow } from './shared.ts'
import { numericAlign } from '../numeric-column.ts'
import { sameScope } from '../../../../ui/scope.ts'

function createBundle(props: ReportProps) {
  const { report, labels } = props
  const { path, listKey } = STOCK_REPORTS[report]
  const id = (part: string) => `stock-${report}-${part}`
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
  const href = (q: ReportQuery) =>
    reportHref(report, q.href, { q: q.q || null, page: q.page > 1 ? String(q.page) : null })
  const range = (answer: ReportAnswer) =>
    `${answer.total ? (answer.page - 1) * answer.query.pageSize + 1 : 0}–${Math.min(answer.total, answer.page * answer.query.pageSize)} / ${answer.total}`
  const store = createPagedCollectionStore<ReportQuery, ReportAnswer>({
    source: props.source,
    query: props.query,
    href,
    announce: range,
    browser,
    rows: `[data-${report}-results]`,
  })
  const failed = () => ['failed', 'offline', 'denied'].includes(store.phase())
  /** Whether a link asks this list for another query, rather than leaving it. */
  const inList = (next: URL) => {
    const current = new URL(location.href)
    return (
      next.origin === current.origin &&
      next.pathname === path &&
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
    if (target?.closest(`#${id('retry')}`)) {
      event.preventDefault()
      store.retry()
      return
    }
    const link = target?.closest<HTMLAnchorElement>('a[href]')
    if (!link || link.target || link.hasAttribute('download')) return
    const next = new URL(link.href)
    if (!inList(next)) return
    event.preventDefault()
    store.navigate(reportQuery(report, next))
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
  const search = createListSearch<ReportQuery>({
    id: id('search'),
    config: props.search,
    target: async (input, signal) => {
      const response = await fetch(
        '/_ket/fn/stock_backend.applySearchFilter' + new URL(props.source, location.href).search,
        {
          method: 'POST',
          credentials: 'same-origin',
          signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...input, listKey, returnTo: href(store.query()) }),
        },
      )
      const payload = await response.json()
      if (!response.ok || payload.ok === false) throw new Error(labels.loadError)
      return reportQuery(report, new URL(payload.value?.href ?? payload.href, location.href))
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
      id: id('warehouse'),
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
      <IslandRegion marker={`${report}-controls`}>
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
        <IslandRegion marker={`${report}-results`} busy={store.phase() === 'loading'}>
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
                  actions={<Button id={id('retry')} label={labels.retry!} variant="secondary" />}
                />
              ) : null,
              failed() && !answer ? null : (
                <FaifoTable<ReportRow>
                  columns={props.columns.map((column) => ({
                    key: column.key,
                    label: column.label,
                    ...(column.priority ? { priority: column.priority } : {}),
                    kind: column.kind ?? 'text',
                    ...numericAlign(column.kind),
                    cell: (row: ReportRow) => String(row[column.key] || '—'),
                    ...(column.sort && answer?.sorts[column.sort]
                      ? {
                          sortHref: answer.sorts[column.sort]!.href,
                          sortDirection: answer.sorts[column.sort]!.direction,
                        }
                      : {}),
                  }))}
                  groups={answer?.groups}
                  rows={answer?.groups?.length ? [] : (answer?.rows ?? [])}
                  id={(row) => row.id}
                  {...(report !== 'aging' ? { rowHref: (row: ReportRow) => row.href ?? '' } : {})}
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
      store.followHistory(ctx.lifetime, (url) => reportQuery(report, url))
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
        <IslandRegion marker={`${report}-footer`}>
          {answer && !failed()
            ? ListChrome({
                status: answer.totals.join(' · '),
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
const bundle = (props: ReportProps) => {
  if (typeof window === 'undefined') return createBundle(props)
  if (!bundles.has(props.key)) bundles.set(props.key, { bundle: createBundle(props), refs: 0 })
  return bundles.get(props.key)!.bundle
}
export const stockReportControls = (props: ReportProps) => bundle(props).controls
export const stockReportResults = (props: ReportProps) => bundle(props).results
export const stockReportFooter = (props: ReportProps) => bundle(props).footer
