import { effect } from '@faifoapp/ketjs-view'
import type { IslandController } from '@faifoapp/ketjs-view'
import { Badge, Button, FaifoTable, ListChrome, Notice, Stack, Text } from 'faifo-design'
import { IslandRegion, PoliteStatus } from '../../../../../ui/client/island-markup.tsx'
import { createListSearch } from '../../../../../ui/client/list-search.ts'
import { createPagedCollectionStore } from '../../../../../ui/client/paged-collection-store.ts'
import { LIST_PATH, queryFromUrl } from '../shared.ts'
type TemplateRow = Record<string, unknown> & { id: string; detailHref: string }
import type { Answer, Props, Query } from '../shared.ts'
import { sameScope } from '../../../../../ui/scope.ts'

function createBundle(props: Props) {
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
  const range = (answer: Answer) =>
    `${answer.total ? (answer.page - 1) * answer.query.pageSize + 1 : 0}–${Math.min(answer.total, answer.page * answer.query.pageSize)} / ${answer.total}`
  const store = createPagedCollectionStore<Query, Answer>({
    source: props.source,
    query: props.query,
    href: (q) => q.href,
    announce: range,
    browser,
    rows: '[data-sale-template-list]',
  })
  /** Whether a link asks this list for another query, rather than leaving it. */
  const inList = (next: URL) => {
    const current = new URL(location.href)
    return (
      next.origin === current.origin &&
      next.pathname === LIST_PATH &&
      !['create', 'dialog'].some((key) => next.searchParams.has(key)) &&
      sameScope(next, current)
    )
  }
  const search = createListSearch<Query>({
    id: 'sale-template-filter',
    config: props.search,
    target: (input) => {
      const target = new URL(store.query().href, location.href)
      if (input.query) target.searchParams.set('q', input.query)
      else target.searchParams.delete('q')
      for (const key of ['kind', 'active']) target.searchParams.delete(key)
      if (input.filters.includes('section')) target.searchParams.set('kind', 'section')
      else if (input.filters.includes('quotation')) target.searchParams.set('kind', 'quotation')
      if (input.filters.includes('archived')) target.searchParams.set('active', 'false')
      else if (input.filters.includes('active')) target.searchParams.set('active', 'true')
      target.searchParams.delete('page')
      const href = target.pathname + target.search
      return queryFromUrl(new URL(href, location.href))
    },
    go: store.navigate,
    stays: inList,
    blocks: store.blocks,
    asking: store.asking,
  })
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
    if (target?.closest('#sale-template-list-retry')) {
      event.preventDefault()
      void store.load(true)
      return
    }
    const link = target?.closest<HTMLAnchorElement>('a[href]')
    if (!link || link.target || link.hasAttribute('download')) return
    const next = new URL(link.href)
    if (!inList(next)) return
    event.preventDefault()
    store.navigate(queryFromUrl(next))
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
  let stopSearch: (() => void) | undefined
  const controls: IslandController = {
    view: () => (
      <IslandRegion marker="sale-template-list-controls">{ListChrome({ query: search.view() })}</IslandRegion>
    ),
    mount: (ctx) => {
      hold(ctx)
      search.mount(ctx)
      let previous: Answer | null = null
      stopSearch = effect(() => {
        const answer = store.value()
        if (answer && answer !== previous) {
          previous = answer
          search.follow(answer.search)
        }
      })
    },
    dispose: () => stopSearch?.(),
  }
  const results: IslandController = {
    view: () => {
      const answer = store.value(),
        phase = store.phase(),
        failed = ['failed', 'offline', 'denied'].includes(phase)
      return (
        <IslandRegion marker="sale-template-list" busy={phase === 'loading'}>
          <Stack
            items={[
              failed ? (
                <Notice
                  tone="danger"
                  title={
                    props.labels[
                      phase === 'denied' ? 'denied' : phase === 'offline' ? 'offline' : 'loadError'
                    ]
                  }
                  message=""
                  actions={
                    <Button id="sale-template-list-retry" label={props.labels.retry} variant="secondary" />
                  }
                />
              ) : null,
              failed && !answer ? null : (
                <FaifoTable
                  columns={['name', 'kind', 'ownerName', 'teamNames', 'validityDays', 'state'].map((key) => ({
                    key,
                    label: props.labels[key],
                    priority: key === 'name' ? ('primary' as const) : undefined,
                    ...(key === 'validityDays' ? { kind: 'number' as const, align: 'end' as const } : {}),
                    cell: (row: TemplateRow) =>
                      key === 'state' ? (
                        <Badge label={props.labels[String(row.state)]} tone="neutral" />
                      ) : (
                        String(row[key] ?? '')
                      ),
                    sortHref: answer?.sort[key]?.href,
                    sortDirection: answer?.sort[key]?.direction,
                  }))}
                  rows={answer?.rows ?? []}
                  groups={answer?.groups}
                  id={(row) => row.id}
                  rowHref={(row) => row.detailHref}
                  responsive="stack"
                  busy={store.dimmed()}
                  loading={!answer && !failed ? { rows: 10 } : undefined}
                  labels={{
                    ...props.labels,
                    ...(answer && !answer.isEmpty
                      ? { empty: props.labels.noMatches, emptyHint: props.labels.noMatchesHint }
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
      store.followHistory(ctx.lifetime, queryFromUrl)
      window.addEventListener('online', () => void store.load(true), { signal: ctx.lifetime })
      window.addEventListener('offline', () => void store.load(true), { signal: ctx.lifetime })
      void store.load()
    },
  }
  const footer: IslandController = {
    view: () => {
      const answer = store.value()
      return (
        <IslandRegion marker="sale-template-list-footer">
          {answer && !answer.groups && !['failed', 'offline', 'denied'].includes(store.phase())
            ? ListChrome({
                pager: {
                  label: props.labels.title,
                  summary: range(answer),
                  previousHref: answer.previous,
                  nextHref: answer.next,
                  previousLabel: props.labels.previousPage,
                  nextLabel: props.labels.nextPage,
                },
              })
            : null}
        </IslandRegion>
      )
    },
    mount: hold,
  }
  return {
    controls,
    results,
    footer,
    dispose: () => {
      stopSearch?.()
      search.dispose()
      store.dispose()
    },
  }
}
const bundles = new Map<string, { bundle: ReturnType<typeof createBundle>; refs: number }>()
function bundle(props: Props) {
  if (typeof window === 'undefined') return createBundle(props)
  if (!bundles.has(props.key)) bundles.set(props.key, { bundle: createBundle(props), refs: 0 })
  return bundles.get(props.key)!.bundle
}
export const templateControls = (props: Props) => bundle(props).controls
export const templateResults = (props: Props) => bundle(props).results
export const templateFooter = (props: Props) => bundle(props).footer
