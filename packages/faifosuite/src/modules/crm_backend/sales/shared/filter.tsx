// The search and filter bar of a sales screen: the suite's SearchFilter over the screen's own address keys.
import type { SearchFilterConfig, SearchFilterLabels } from 'faifo-design'
import { effect } from '@faifoapp/ketjs-view'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { createListSearch } from '../../../../ui/client/list-search.ts'
import { holdStaleRows, onStaleRows } from '../../../../ui/client/stale-rows.ts'
import { sameScope } from '../../../../ui/scope.ts'
import type { Mounted } from './screen-island.tsx'

/** One address key a reader may filter by, with the values it takes; a second choice replaces the first. */
export type FilterParam = {
  param: string
  label: string
  options: { id: string; label: string }[]
}

/** A row of a list or a card of the board: each opens a record. */
const ROWS = '[data-ui="ft-row"], [data-ui="kanban-card"]'

export const createScreenFilter = (options: {
  id: string
  labels: SearchFilterLabels
  /** The address the page shows, as query parameters. */
  address: () => URLSearchParams
  params: () => FilterParam[]
  /** Shows the page for a new search, and answers whether that added a history entry. */
  apply: (change: Record<string, string | null>, mode: 'push' | 'replace') => boolean
  /** Whether the rows or cards on screen answer the address before. */
  stale: () => boolean
}) => {
  const config = (): SearchFilterConfig => {
    const address = options.address(),
      params = options.params()
    const chosen = params.flatMap((param) => {
      const option = param.options.find((one) => one.id === address.get(param.param))
      return option ? [{ param, option }] : []
    })
    return {
      name: options.id,
      applyOnInput: true,
      size: 'compact',
      capabilities: { groupBy: false, favorites: false, customFilters: false },
      query: address.get('q') ?? '',
      facets: chosen.map(({ param, option }) => ({
        id: `${param.param}:${option.id}`,
        type: 'filter' as const,
        label: `${param.label}: ${option.label}`,
      })),
      filters: params
        .filter((param) => param.options.length)
        .map((param) => ({
          id: param.param,
          label: param.label,
          group: param.param,
          active: chosen.some((one) => one.param === param),
          options: param.options.map((option) => ({
            id: `${param.param}:${option.id}`,
            label: option.label,
            active: address.get(param.param) === option.id,
          })),
        })),
      groupBy: [],
      favorites: [],
      customFilterFields: [],
      labels: options.labels,
    }
  }
  const blocks = (target: EventTarget | null) => onStaleRows(target, ROWS, options.stale)
  let shown = config()
  const search = createListSearch<Record<string, string | null>>({
    id: options.id,
    config: shown,
    target: (input) => {
      const change: Record<string, string | null> = { q: input.query.trim() || null, page: null }
      for (const { param } of options.params()) {
        // The newest choice of a key is the last chip.
        const last = input.filters.filter((id) => id.startsWith(`${param}:`)).at(-1)
        change[param] = last ? last.slice(param.length + 1) : null
      }
      return change
    },
    go: options.apply,
    // A screen has a path of its own; a dialog over it is not another query of its list.
    stays: (next) =>
      next.pathname === location.pathname &&
      !next.searchParams.has('dialog') &&
      sameScope(next, new URL(location.href)),
    blocks,
  })
  let stop = () => {}
  return {
    view: (): JSXChild => search.view(),
    mount: (mounted: Mounted) => {
      if (!mounted.root.querySelector('[data-ui="search-filter"]')) return
      search.mount(mounted as unknown as Parameters<typeof search.mount>[0])
      holdStaleRows(blocks, mounted.lifetime)
      stop = effect(() => {
        const next = config()
        if (JSON.stringify(next) === JSON.stringify(shown)) return
        shown = next
        search.follow(next)
      })
    },
    dispose: () => {
      stop()
      search.dispose()
    },
  }
}
export type ScreenFilter = ReturnType<typeof createScreenFilter>
