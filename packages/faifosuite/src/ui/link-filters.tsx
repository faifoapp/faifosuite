// Filters of a list whose address holds the whole choice: each menu entry, date range and chip leads to
// the address it would show, so Back, Forward and a new tab keep the filter without a store.

import type { TemplateResult } from '@faifoapp/ketjs-view'
import { AppliedFilters, DateRangePicker, Menu } from 'faifo-design'
import { hiddenInputs } from './form.tsx'
import { scopeFields } from './scope.ts'

/** The query keys that hold the page of a list; a new filter starts from the first one. */
const PAGE_KEYS = ['page', 'offset']

/** `url` with the query `changes`; an empty value removes its key. */
export const filterHref = (url: URL, changes: Readonly<Record<string, string>>): string => {
  const target = new URL(url)
  for (const key of PAGE_KEYS) target.searchParams.delete(key)
  for (const [key, value] of Object.entries(changes))
    if (value) target.searchParams.set(key, value)
    else target.searchParams.delete(key)
  return `${target.pathname}${target.search}`
}

export type FilterChoice = { value: string; label: string }

/** One filter that takes one value, as a menu of links. */
export const filterMenu = (o: {
  id: string
  url: URL
  name: string
  label: string
  allLabel: string
  choices: readonly FilterChoice[]
}): TemplateResult => {
  const chosen = o.choices.find((choice) => choice.value === o.url.searchParams.get(o.name))
  return Menu({
    id: o.id,
    label: `${o.label}: ${chosen?.label ?? o.allLabel}`,
    size: 'compact',
    selectionMode: 'single',
    count: chosen ? 1 : 0,
    items: [
      { id: 'all', label: o.allLabel, href: filterHref(o.url, { [o.name]: '' }), checked: !chosen },
      ...o.choices.map((choice) => ({
        id: choice.value,
        label: choice.label,
        href: filterHref(o.url, { [o.name]: choice.value }),
        checked: choice === chosen,
      })),
    ],
  })
}

/**
 * A date range that applies when its calendar closes. `carried` names the other filters it keeps, and
 * `names` the two dates in the address when they are not `from` and `to`.
 */
export const filterDates = (o: {
  id: string
  names?: readonly [string, string]
  url: URL
  label: string
  startLabel: string
  endLabel: string
  start?: string
  end?: string
  carried: readonly string[]
  locale: 'vi' | 'en'
}): TemplateResult => (
  <form method="get" action={o.url.pathname}>
    {hiddenInputs({
      ...scopeFields(o.url),
      ...Object.fromEntries(
        o.carried.flatMap((key) =>
          o.url.searchParams.get(key) ? [[key, o.url.searchParams.get(key)!]] : [],
        ),
      ),
    })}
    <DateRangePicker
      id={o.id}
      variant="filter"
      applyOnClose
      locale={o.locale}
      label={o.label}
      startLabel={o.startLabel}
      endLabel={o.endLabel}
      start={{ id: `${o.id}-from`, name: o.names?.[0] ?? 'from', value: o.start ?? '' }}
      end={{ id: `${o.id}-to`, name: o.names?.[1] ?? 'to', value: o.end ?? '' }}
    />
  </form>
)

/** The filters in force as chips, each with the way to drop it; nothing when none is. */
export const filterChips = (o: {
  url: URL
  label: string
  clearLabel: string
  filters: readonly { names: readonly string[]; label: string; value: string }[]
}): TemplateResult | null => {
  const without = (names: readonly string[]) =>
    filterHref(o.url, Object.fromEntries(names.map((name) => [name, ''])))
  return o.filters.length ? (
    <AppliedFilters
      label={o.label}
      filters={o.filters.map((filter) => ({
        id: filter.names.join('-'),
        label: filter.label,
        value: filter.value,
        removeHref: without(filter.names),
      }))}
      clearHref={without(o.filters.flatMap((filter) => filter.names))}
      clearLabel={o.clearLabel}
    />
  ) : null
}
