// A CRM collection as three client islands over one store (./store.ts): the search bar in the page's
// controls, the rows in its body, the total and the pager in its footer. Import batches, tags, tagged
// records and the leaderboard use it. The server draws the first page of rows, so an address opened
// directly reads the same without script.
//
// Following a filter or the pager is one `pushState` and one read. One run of typing is one entry, which
// Enter ends, so Back returns to the search shown before (`ui/client/list-search.ts`). The rows of the
// query before do nothing while the next ones are read.
import type { IslandController } from '@faifoapp/ketjs-view'
import {
  BULK_CLEAR_COMMAND,
  Button,
  EmptyState,
  LinkButton,
  ListChrome,
  Notice,
  Stack,
  Text,
  createFaifoTableView,
} from 'faifo-design'
import { IslandRegion, PoliteStatus } from '../../../ui/client/island-markup.tsx'
import { createListSearch } from '../../../ui/client/list-search.ts'
import { loadingState } from '../../../ui/state.tsx'
import { isSameList, searchedHref, urlOf } from './address.ts'
import { createListStore } from './store.ts'
import type { CrmListProps, ListAnswer } from './types.ts'

const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/gu, (match, key: string) => (key in values ? String(values[key]) : match))

function createBundle(props: CrmListProps) {
  const { labels, marker } = props
  const store = createListStore(props)
  const retryId = `${marker}-retry`
  let rows: HTMLElement | undefined
  const inList = (next: URL) => next.origin === location.origin && isSameList(next, props.href, props.params)

  const bar = createListSearch<string>({
    id: `${marker}-filter`,
    config: props.initial.search!,
    target: (input) => searchedHref(store.href(), props.params, input),
    go: store.navigate,
    stays: inList,
    blocks: store.blocks,
  })

  const bulkForm = () =>
    props.selection ? (document.getElementById(props.selection.formId) as HTMLFormElement | null) : null
  /** The bulk form returns to the list as it is now, not as the server first drew it. */
  const followForm = () => {
    const field = bulkForm()?.elements.namedItem('query') as HTMLInputElement | null | undefined
    if (field) field.value = urlOf(store.href()).search.slice(1)
  }
  const recount = () => queueMicrotask(() => rows?.dispatchEvent(new Event('change', { bubbles: true })))
  const clearChecked = () => {
    store.check([], null)
    for (const box of rows?.querySelectorAll<HTMLInputElement>(
      '[data-ui="ft-row-select"], [data-ui="ft-select-all"]',
    ) ?? [])
      box.checked = false
    recount()
  }
  store.onAnswer((answer) => {
    if (answer.search) bar.follow(answer.search)
    if (props.selection) {
      followForm()
      recount()
    }
  })

  const click = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest(`#${retryId}`)) return store.retry()
    const link = target?.closest<HTMLAnchorElement>('a[href]')
    if (!link || link.target || props.covered) return
    const next = new URL(link.href)
    if (!inList(next)) return
    event.preventDefault()
    store.navigate(`${next.pathname}${next.search}`)
  }

  const range = (answer: ListAnswer) => {
    const from = answer.total ? (answer.page - 1) * answer.pageSize + 1 : 0
    return { from, to: Math.min(answer.page * answer.pageSize, answer.total), total: answer.total }
  }

  const controls: IslandController = {
    view: () => (
      <IslandRegion marker={`${marker}-controls`}>{ListChrome({ query: bar.view() })}</IslandRegion>
    ),
    mount: (context) => {
      hold(props.key, context.lifetime)
      bar.mount(context)
    },
  }

  const table = (answer: ListAnswer) =>
    createFaifoTableView(
      {
        id: `${marker}-table`,
        config: {
          columns: props.columns,
          rows: answer.rows,
          total: answer.total,
          idField: 'id',
          locale: props.lang === 'en' ? 'en' : 'vi',
          groupBy: [],
          pager: false,
          labels,
          ...(props.selection ? { selection: props.selection } : {}),
        },
      },
      {},
      {
        ...(answer.rows.some((row) => row.detailHref)
          ? { rowHref: (row) => String((row as ListAnswer['rows'][number]).detailHref) }
          : {}),
        busy: store.dimmed(),
        responsive: 'stack',
        ...(props.selection
          ? {
              selectionState: {
                ids: store.checked(),
                anchor: store.anchor(),
                onChange: (ids: string[], anchor: string | null) => store.check(ids, anchor),
              },
            }
          : {}),
      },
    ).view()

  const empty = (answer: ListAnswer) =>
    answer.isEmpty ? (
      <EmptyState
        visual="start"
        title={labels.empty}
        message={labels.emptyHint}
        actions={
          props.createHref && labels.create ? (
            <LinkButton label={labels.create} href={props.createHref} variant="primary" />
          ) : undefined
        }
      />
    ) : (
      <EmptyState
        visual="search"
        title={labels.noMatch}
        message={answer.query.q ? fill(labels.noMatchQuery, { q: answer.query.q }) : labels.noMatchHint}
        actions={<LinkButton label={labels.clearFilters} href={answer.clear} variant="secondary" />}
      />
    )

  const results: IslandController = {
    view: () => {
      const phase = store.phase()
      const answer = phase === 'denied' ? undefined : store.answer()
      const failed = phase === 'failed' || phase === 'offline'
      return (
        <IslandRegion marker={marker} busy={phase === 'loading'}>
          {phase === 'denied' ? (
            <EmptyState visual="locked" title={labels.deniedTitle} message={labels.deniedMessage} />
          ) : (
            <Stack
              items={[
                failed ? (
                  <Notice
                    tone={phase === 'failed' ? 'danger' : 'warning'}
                    title={phase === 'failed' ? labels.failed : labels.offline}
                    message={labels.retryHint}
                    actions={<Button id={retryId} label={labels.retry} variant="secondary" />}
                  />
                ) : null,
                answer
                  ? answer.total
                    ? table(answer)
                    : empty(answer)
                  : failed
                    ? null
                    : loadingState(labels.loading),
              ].filter(Boolean)}
            />
          )}
          <PoliteStatus>
            <Text visuallyHidden>
              {answer && phase === 'ready'
                ? answer.total
                  ? fill(labels.announce, range(answer))
                  : labels.announceNone
                : ''}
            </Text>
          </PoliteStatus>
        </IslandRegion>
      )
    },
    mount: (context) => {
      hold(props.key, context.lifetime)
      const signal = context.lifetime
      rows = context.root as unknown as HTMLElement
      rows.addEventListener('click', click, { signal })
      store.attach(signal)
      document.addEventListener(
        'ket:popstate',
        (event) => {
          if (props.covered || !store.returned()) return
          event.preventDefault()
        },
        { signal },
      )
      window.addEventListener('online', () => store.phase() === 'offline' && store.retry(), { signal })
      if (!props.selection) return
      const { formId } = props.selection
      document.addEventListener(
        'click',
        (event) => {
          const command = event.target instanceof Element ? event.target.closest('button') : null
          if (command?.name === BULK_CLEAR_COMMAND && command.getAttribute('form') === formId) clearChecked()
        },
        { signal },
      )
      followForm()
      recount()
    },
  }

  const footer: IslandController = {
    view: () => {
      const answer = store.phase() === 'denied' ? undefined : store.answer()
      return (
        <IslandRegion marker={`${marker}-footer`}>
          {answer?.summary ? <Text>{answer.summary}</Text> : null}
          {answer && answer.pages > 1
            ? ListChrome({
                pager: {
                  label: labels.pages,
                  summary: fill(labels.range, range(answer)),
                  previousHref: answer.previous ?? undefined,
                  nextHref: answer.next ?? undefined,
                  previousLabel: labels.previous,
                  nextLabel: labels.next,
                },
              })
            : null}
        </IslandRegion>
      )
    },
    mount: (context) => {
      hold(props.key, context.lifetime)
      ;(context.root as unknown as HTMLElement).addEventListener('click', click, {
        signal: context.lifetime,
      })
    },
  }

  return {
    controls,
    results,
    footer,
    dispose: () => {
      bar.dispose()
      store.dispose()
    },
  }
}

// The browser shares one bundle between the three islands of one render; the last to go drops it.
const bundles = new Map<string, { bundle: ReturnType<typeof createBundle>; held: number }>()
const hold = (key: string, lifetime: AbortSignal) => {
  const kept = bundles.get(key)
  if (!kept) return
  kept.held++
  lifetime.addEventListener(
    'abort',
    () => {
      if (--kept.held > 0) return
      kept.bundle.dispose()
      bundles.delete(key)
    },
    { once: true },
  )
}
const bundleOf = (props: CrmListProps) => {
  if (typeof document === 'undefined') return createBundle(props)
  const kept = bundles.get(props.key) ?? { bundle: createBundle(props), held: 0 }
  bundles.set(props.key, kept)
  return kept.bundle
}

export const crmListControls = (props: CrmListProps): IslandController => bundleOf(props).controls
export const crmListResults = (props: CrmListProps): IslandController => bundleOf(props).results
export const crmListFooter = (props: CrmListProps): IslandController => bundleOf(props).footer
