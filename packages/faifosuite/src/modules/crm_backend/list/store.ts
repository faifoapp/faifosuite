// The state of one CRM list on the page. The address is the query; reading, keeping and holding rows is the
// lists' common core (ui/client/list-core.ts). The server drew the first page, so mounting reads nothing.
// What was read lives as long as the page it was drawn for: a command that wrote draws the page again.
import { READS_ONLY } from '../../../ui/drawn-company.ts'
import { batch, signal } from '@faifoapp/ketjs-view'
import { createListCore, ListReadError, type ListPhase } from '../../../ui/client/list-core.ts'
import { softNavigate } from '../../../ui/client/soft-navigate.ts'
import { isSameList, listHref, pathOf, urlOf } from './address.ts'
import type { CrmListProps, ListAnswer } from './types.ts'

const readPage = async (read: string, href: string, signal: AbortSignal): Promise<ListAnswer> => {
  const response = await fetch(read, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', accept: 'application/json', ...READS_ONLY },
    body: JSON.stringify({ href }),
    signal,
  })
  const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; value?: ListAnswer }
  if (!response.ok || !payload.ok) throw new ListReadError(response.status)
  const answer = payload.value
  if (!answer || !Array.isArray(answer.rows) || !Number.isSafeInteger(answer.total))
    throw new Error('Invalid list answer')
  return answer
}

/** What the server draws, and what the browser shows until its islands are mounted. */
const still = (props: CrmListProps) => ({
  href: () => props.href,
  answer: (): ListAnswer | undefined => props.initial,
  phase: (): ListPhase => 'ready',
  dimmed: () => false,
  checked: (): readonly string[] => props.checked ?? [],
  anchor: (): string | null => null,
  check: (_ids: readonly string[], _anchor: string | null) => {},
  /** Whether a click on `target` does nothing: its row answers another address than the one in force. */
  blocks: (_target: EventTarget | null): boolean => false,
  /** Answers whether it added a history entry. */
  navigate: (_href: string, _mode?: 'push' | 'replace'): boolean => false,
  retry: () => {},
  returned: (): boolean => false,
  attach: (_lifetime: AbortSignal) => {},
  onAnswer: (_seen: (answer: ListAnswer) => void) => {},
  dispose: () => {},
})
export type ListStore = ReturnType<typeof still>

export const createListStore = (props: CrmListProps): ListStore => {
  if (typeof document === 'undefined') return still(props)
  const href = signal(props.href)
  const checked = signal<readonly string[]>(props.checked ?? [])
  let anchor: string | null = null
  const watchers = new Set<(answer: ListAnswer) => void>()
  const tell = (answer: ListAnswer) => {
    for (const seen of watchers) seen(answer)
  }
  const check = (ids: readonly string[], from: string | null) => {
    anchor = from
    checked.set(ids)
  }

  const core = createListCore<ListAnswer>({
    key: href,
    load: (signal) => readPage(props.read, href(), signal),
    initial: props.initial,
    rows: `[data-${props.marker}] [data-ui="ft-row"]`,
    left: () => check([], null),
    began: (kept) => kept && tell(kept),
    settle: (answer) => {
      // A page past the end comes back as the last one; the address says so without a new entry.
      if (answer.href !== href()) {
        if (isSameList(new URL(location.href), props.href, props.params))
          history.replaceState(history.state, '', answer.href)
        href.set(answer.href)
      }
      const kept = checked().filter((id) => answer.rows.some((row) => row.id === id))
      if (kept.length !== checked().length) check(kept, null)
    },
    shown: tell,
  })
  core.keepInitial()

  const show = (next: string) => {
    // The company first: what the one before answered is dropped, also for the address already shown.
    const moved = core.follow() || next !== href.peek()
    batch(() => {
      check([], null)
      href.set(next)
    })
    if (moved) void core.read()
  }

  return {
    href,
    answer: () => core.answer() ?? undefined,
    phase: core.phase,
    dimmed: core.dimmed,
    blocks: core.blocks,
    checked,
    anchor: () => anchor,
    check,
    navigate: (next, mode = 'push') => {
      if (!isSameList(urlOf(next), props.href, props.params)) {
        softNavigate(next)
        return false
      }
      const target = listHref(urlOf(next), props.params)
      const added = mode === 'push' && target !== pathOf(new URL(location.href))
      if (added) history.pushState(null, '', target)
      else if (mode === 'replace') history.replaceState(history.state, '', target)
      show(target)
      return added
    },
    retry: () => void core.read(),
    returned: () => {
      const here = new URL(location.href)
      if (!isSameList(here, props.href, props.params)) return false
      show(listHref(here, props.params))
      return true
    },
    attach: core.hold,
    onAnswer: (seen) => {
      watchers.add(seen)
    },
    dispose: () => {
      core.dispose()
      watchers.clear()
    },
  }
}
