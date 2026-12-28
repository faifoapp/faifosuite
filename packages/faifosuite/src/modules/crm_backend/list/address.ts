// The address of a CRM list: which addresses are this list, and the same one with something changed.
import { sameScope } from '../../../ui/scope.ts'
import type { ListParams } from './types.ts'

export const urlOf = (href: string): URL => new URL(href, 'http://ket.local')
export const pathOf = (url: URL): string => `${url.pathname}${url.search}`

/** The list behind an address: without what is open over it, and without a first page's parameter. */
export const listHref = (url: URL, params: ListParams): string => {
  const list = new URL(url)
  for (const name of [...params.overlay, 'notice']) list.searchParams.delete(name)
  const page = Number(list.searchParams.get(params.page.name))
  if (!(page > (params.page.by === 'page' ? 1 : 0))) list.searchParams.delete(params.page.name)
  return pathOf(list)
}

/** Whether `next` is the list at `href` with some other query. */
export const isSameList = (next: URL, href: string, params: ListParams): boolean => {
  const list = urlOf(href)
  return (
    next.pathname === list.pathname &&
    !params.overlay.some((name) => next.searchParams.get(name)) &&
    params.pin.every((name) => next.searchParams.get(name) === list.searchParams.get(name)) &&
    sameScope(next, list)
  )
}

/** The address after the search bar changed: one choice for each filter, back on the first page. */
export const searchedHref = (
  href: string,
  params: ListParams,
  input: { query: string; filters: readonly string[] },
): string => {
  const url = urlOf(href)
  const put = (name: string, value: string | undefined) =>
    value ? url.searchParams.set(name, value) : url.searchParams.delete(name)
  put(params.search, input.query.trim())
  for (const name of params.filters) {
    const chosen = input.filters
      .filter((id) => id.startsWith(`${name}:`))
      .map((id) => id.slice(name.length + 1))
    // The bar keeps the earlier choice beside the new one until the answer comes; the new one wins.
    put(name, chosen.find((value) => value !== url.searchParams.get(name)) ?? chosen[0])
  }
  url.searchParams.delete(params.page.name)
  return pathOf(url)
}
