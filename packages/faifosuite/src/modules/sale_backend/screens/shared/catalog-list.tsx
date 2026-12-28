// A Sales catalog's list as three client islands over one paged store: the search and one facet in the page's
// controls, the table in its body, the pager in its footer. Tags, teams and invoicing policies name their
// address, their facet and their columns; the rest is the same list.
import type { IslandController, JSXChild } from '@faifoapp/ketjs-view'
import { Badge, Button, FaifoTable, ListChrome, Notice, Stack, Text } from 'faifo-design'
import type { FaifoTableColumn } from 'faifo-design'
import { IslandRegion, PoliteStatus } from '../../../../ui/client/island-markup.tsx'
import { createPagedCollectionStore } from '../../../../ui/client/paged-collection-store.ts'
import type { CatalogAddress } from './catalog-address.ts'
import type { CatalogAnswer, CatalogProps, CatalogQuery, CatalogRow } from './catalog-types.ts'
import { sameScope, singleScopeFields } from '../../../../ui/scope.ts'

export type CatalogColumn<R> = {
  key: string
  kind?: FaifoTableColumn['kind']
  align?: 'end'
  /** The `sort` this column asks for; `null` for the order the list has without one. */
  sort?: string | null
  /** What the cell shows; the value itself when it is left out. */
  cell?: (row: R, labels: CatalogProps['labels']) => JSXChild
}
export type Catalog<R> = {
  /** Names the islands' regions and ids, such as `sale-tag`. */
  marker: string
  address: CatalogAddress
  /** The one filter: its parameter, its choices (the first is in force without one) and their labels. */
  facet: { name: string; choices: readonly string[]; label: (choice: string) => string }
  columns: readonly CatalogColumn<R>[]
}

const createBundle = <R extends CatalogRow>(catalog: Catalog<R>, props: CatalogProps, drop: () => void) => {
  type Answer = CatalogAnswer<R, string>
  const { marker, address, facet } = catalog
  const [first] = facet.choices
  const unsorted = catalog.columns.find((column) => column.sort === null)?.key
  let refs = 0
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
  const href = (q: CatalogQuery) =>
    address.href(q.href, { q: q.q || null, page: q.page > 1 ? String(q.page) : null })
  const range = (answer: Answer) =>
    `${answer.total ? (answer.page - 1) * answer.query.pageSize + 1 : 0}–${Math.min(answer.total, answer.page * answer.query.pageSize)} / ${answer.total}`
  const store = createPagedCollectionStore<CatalogQuery, Answer>({
    source: props.source,
    query: props.query,
    href,
    announce: range,
    browser,
    rows: `[data-${marker}-results]`,
  })
  const labels = props.labels
  const failed = () => ['failed', 'offline', 'denied'].includes(store.phase())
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
    if (target?.closest(`#${marker}-retry`)) {
      event.preventDefault()
      store.retry()
      return
    }
    const link = target?.closest<HTMLAnchorElement>('a[href]')
    if (!link || link.target || link.hasAttribute('download')) return
    const next = new URL(link.href),
      current = new URL(location.href)
    if (
      next.origin !== current.origin ||
      next.pathname !== address.path ||
      ['record', 'create', 'dialog'].some((key) => next.searchParams.has(key)) ||
      !sameScope(next, current)
    )
      return
    event.preventDefault()
    store.navigate(address.query(next))
  }
  const hold = (ctx: Parameters<NonNullable<IslandController['mount']>>[0]) => {
    refs++
    ctx.lifetime.addEventListener(
      'abort',
      () => {
        if (--refs > 0) return
        store.dispose()
        drop()
      },
      { once: true },
    )
    ;(ctx.root as unknown as HTMLElement).addEventListener('click', click, { signal: ctx.lifetime })
  }
  const controls: IslandController = {
    view: () => {
      const query = store.query(),
        url = new URL(href(query), 'http://ket.local'),
        answer = store.value()
      return (
        <IslandRegion marker={`${marker}-controls`}>
          {ListChrome({
            search: {
              id: `${marker}-search`,
              action: address.path,
              name: 'q',
              value: query.q,
              label: labels.search!,
              placeholder: labels.search!,
              submitLabel: labels.searchSubmit!,
              hidden: {
                ...singleScopeFields(url),
                ...Object.fromEntries(
                  address.kept
                    .filter((key) => key !== 'q' && url.searchParams.has(key))
                    .map((key) => [key, url.searchParams.get(key)!]),
                ),
              },
            },
            filtersLabel: labels[facet.name],
            facets: facet.choices.map((key) => ({
              id: key,
              label: labels[facet.label(key)]!,
              href: address.href(href(query), { [facet.name]: key === first ? null : key, page: null }),
              active: (url.searchParams.get(facet.name) ?? first) === key,
              count: answer && !failed() ? answer.counts[key] : undefined,
            })),
          })}
        </IslandRegion>
      )
    },
    mount: (ctx) => {
      hold(ctx)
      const root = ctx.root as unknown as HTMLElement
      root.addEventListener(
        'input',
        (event) => {
          const input = event.target
          if (input instanceof HTMLInputElement && input.id === `${marker}-search`) store.search(input.value)
        },
        { signal: ctx.lifetime },
      )
      root.addEventListener(
        'submit',
        (event) => {
          const form = event.target
          if (!(form instanceof HTMLFormElement) || !form.querySelector(`#${marker}-search`)) return
          event.preventDefault()
          const next = address.href(href(store.query()), {
            q: String(new FormData(form).get('q') ?? ''),
            page: null,
          })
          store.navigate(address.query(new URL(next, location.href)))
        },
        { signal: ctx.lifetime },
      )
    },
  }
  /** The header's link and direction: following the column in force turns it around. */
  const sorting = (url: URL, sort: string | null) => {
    const { searchParams } = url
    const down = searchParams.get('dir') === 'desc'
    return {
      sortHref: address.href(`${url.pathname}${url.search}`, {
        sort,
        dir: searchParams.get('sort') === sort && !down ? 'desc' : null,
        page: null,
      }),
      sortDirection:
        (searchParams.get('sort') ?? unsorted) === (sort ?? unsorted)
          ? down
            ? ('desc' as const)
            : ('asc' as const)
          : undefined,
    }
  }
  const results: IslandController = {
    view: () => {
      const answer = store.value(),
        query = store.query(),
        url = new URL(href(query), 'http://ket.local')
      return (
        <IslandRegion marker={`${marker}-results`} busy={store.phase() === 'loading'}>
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
                  actions={<Button id={`${marker}-retry`} label={labels.retry!} variant="secondary" />}
                />
              ) : null,
              failed() && !answer ? null : (
                <FaifoTable<R>
                  columns={catalog.columns.map(({ key, sort, cell, ...column }) => ({
                    ...column,
                    key,
                    label: labels[key]!,
                    priority: key === 'name' ? ('primary' as const) : undefined,
                    cell: (row: R) => (cell ? cell(row, labels) : String(row[key] ?? '') || '—'),
                    ...(sort === undefined ? {} : sorting(url, sort)),
                  }))}
                  rows={answer?.rows ?? []}
                  id={(row) => row.id}
                  rowHref={(row) => row.editHref}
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
      store.followHistory(ctx.lifetime, address.query)
      window.addEventListener('online', () => store.retry(), { signal: ctx.lifetime })
      window.addEventListener('offline', () => store.retry(), { signal: ctx.lifetime })
      document.addEventListener(
        'faifo:records-changed',
        (event) => {
          const detail = (event as CustomEvent).detail
          if (!detail?.kind || String(detail.kind).startsWith('sale.')) {
            event.preventDefault()
            store.invalidate()
          }
        },
        { signal: ctx.lifetime },
      )
      void store.load()
    },
  }
  const footer: IslandController = {
    view: () => {
      const answer = store.value()
      return (
        <IslandRegion marker={`${marker}-footer`}>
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
  return { controls, results, footer }
}

/** The name of a row, with a mark on one that is archived. */
export const nameCell = (row: CatalogRow, labels: CatalogProps['labels']): JSXChild =>
  row.active === false ? <Stack items={[row.name, <Badge label={labels.archived!} />]} /> : row.name

/** The three islands of one catalog. In the browser those of one page share a store until the last leaves. */
export const catalogList = <R extends CatalogRow>(catalog: Catalog<R>) => {
  const bundles = new Map<string, ReturnType<typeof createBundle<R>>>()
  const bundle = (props: CatalogProps) => {
    if (typeof window === 'undefined') return createBundle(catalog, props, () => {})
    const kept = bundles.get(props.key) ?? createBundle(catalog, props, () => bundles.delete(props.key))
    bundles.set(props.key, kept)
    return kept
  }
  return {
    controls: (props: CatalogProps) => bundle(props).controls,
    results: (props: CatalogProps) => bundle(props).results,
    footer: (props: CatalogProps) => bundle(props).footer,
  }
}
