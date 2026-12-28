import { copyScope } from '../../../../ui/scope.ts'

export const LIST_PATH = '/admin/sales/expenses'

/** The list a record was opened from, at its row, when `returnTo` names it; the bare list otherwise. */
export function recordBack(url: URL): string {
  const target = url.searchParams.get('returnTo')
  if (target) {
    try {
      const back = new URL(target, url)
      if (back.origin === url.origin && back.pathname === LIST_PATH)
        return `${back.pathname}${back.search}${back.hash}`
    } catch {}
  }
  const back = new URL(LIST_PATH, url)
  copyScope(url, back)
  return `${back.pathname}${back.search}`
}
