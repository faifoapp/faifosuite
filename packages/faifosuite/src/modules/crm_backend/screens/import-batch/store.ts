// The progress of a running batch. One Mirror entry reads the batch's status every few seconds while the
// page shows it; the entry, its timer and a read under way end with the island.
import { createMirror, effect } from '@faifoapp/ketjs-view'
import { createContextScope } from '../../../../ui/client/context-scope.ts'
import { softNavigate } from '../../../../ui/client/soft-navigate.ts'

const POLL_MS = 2_500
/** A batch still "running" but untouched this long may be resumed, as `crm.import.resume` allows. */
export const STALLED_MS = 60_000

export type Progress = {
  state: string
  version: number
  cursor: number
  total: number
  counts: Record<string, number>
  stalled: boolean
}
type StatusAnswer = {
  batch?: Omit<Progress, 'stalled' | 'counts'> & { counts: unknown; updatedAt: string }
  clock: number
}

const parse = (raw: unknown): Progress => {
  const { batch, clock } = raw as StatusAnswer
  if (!batch) throw new Error('Invalid batch status')
  const { state, version, cursor, total, counts, updatedAt } = batch
  return {
    state,
    version,
    cursor,
    total,
    counts: (typeof counts === 'string' ? JSON.parse(counts) : counts) ?? {},
    stalled: clock - Date.parse(updatedAt) >= STALLED_MS,
  }
}

export const createProgressStore = (statusHref: string, initial: Progress) => {
  if (typeof document === 'undefined')
    return { progress: (): Progress | null => initial, attach: (_lifetime: AbortSignal) => {} }
  const company = createContextScope()
  const mirror = createMirror({ staleMs: POLL_MS, scope: company.scope })
  const key = ['crm-import-status', statusHref] as const
  mirror.seed(key, initial)
  const reading = mirror.read({
    key: () => key,
    load: ([, href], { signal }) =>
      company.read(async () => {
        const response = await fetch(href, {
          signal,
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return (await response.json()) as unknown
      }),
    parse,
    pollMs: POLL_MS,
  })
  /** None once the company changed and the new one has not answered: this batch is not known to be its own. */
  const progress = (): Progress | null => reading.data() ?? (company.moved() ? null : initial)

  return {
    progress,
    attach: (lifetime: AbortSignal) => {
      mirror.attach(lifetime)
      // The page's buttons and tabs change once the batch stops running, so the page is read again; a
      // reader in the middle of a field or a dialog finishes there first.
      const busy = () =>
        Boolean(
          document.activeElement?.closest('input, select, textarea') ||
            document.querySelector('section[role="dialog"], section[role="alertdialog"], dialog[open]'),
        )
      let due = false
      const renew = () => {
        if (!due || lifetime.aborted || busy()) return
        due = false
        softNavigate(location.href)
      }
      const stop = effect(() => {
        const now = progress()
        if (!now) return
        // A stop confirmed after more rows were written still names the version now stored.
        const form = document.getElementById('import-confirm') as HTMLFormElement | null
        const version = form?.elements.namedItem('version') as HTMLInputElement | null | undefined
        if (version) version.value = String(now.version)
        if (now.state === 'running' && now.stalled === initial.stalled) return
        due = true
        setTimeout(renew)
      })
      document.addEventListener('focusout', () => setTimeout(renew), { signal: lifetime })
      lifetime.addEventListener(
        'abort',
        () => {
          stop()
          reading.dispose()
          mirror.dispose()
        },
        { once: true },
      )
    },
  }
}
