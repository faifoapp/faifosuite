import { recordModalClosedHref } from '../../../../ui/record-islands.tsx'
import { closedHref, pageUrl } from '../room-operations/work.ts'

export type BoardHref = (patch: Record<string, string | null>) => string

/** Links that keep the board's filters: a value sets a parameter, `null` removes it, and no dialog stays open. */
export const boardHref =
  (address: string): BoardHref =>
  (patch) => {
    const next = pageUrl(closedHref(recordModalClosedHref(pageUrl(address))))
    for (const [key, value] of Object.entries(patch))
      if (value === null) next.searchParams.delete(key)
      else next.searchParams.set(key, value)
    return next.pathname + next.search
  }
