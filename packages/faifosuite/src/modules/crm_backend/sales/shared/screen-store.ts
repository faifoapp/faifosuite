// What a sales screen knows: the address it shows, the reading that answers it and the outcome of the last
// command. The reading is a Mirror keyed by the address and scoped to the language, company and branch in it
// and to the company the session works in, which another tab may change.
import { READS_ONLY } from '../../../../ui/drawn-company.ts'
import { createMirror, defineStore } from '@faifoapp/ketjs-view'
import type { MirrorKey, ReadonlySignal, Signal } from '@faifoapp/ketjs-view'
import { salesModelQuery } from '../address.mjs'
import { adminSalesRoutes } from '../routes.mjs'
import { rereadOnReturn } from '../../../../ui/client/revisit.ts'
import { createContextScope } from '../../../../ui/client/context-scope.ts'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'
import type { WriteState } from '../../../../ui/client/write-form.ts'
import type { SalesModel, SalesNotice, SalesPageProps } from './types.ts'

export const SALES_TAG = 'crm.sales'

export class SalesReadError extends Error {
  readonly status: number
  constructor(status: number) {
    super(`CRM read failed (${status})`)
    this.status = status
  }
}

/** `POST` of one sales read; its reply is `{ ok, value }`. */
const postRead = async (path: string, body: unknown, signal: AbortSignal): Promise<unknown> => {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json', ...READS_ONLY },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok) throw new SalesReadError(response.status)
  const reply = (await response.json()) as { ok?: boolean; value?: unknown }
  if (reply?.ok !== true || !reply.value) throw new SalesReadError(500)
  return reply.value
}

export const scopeOf = (query: string): string => {
  const params = new URLSearchParams(query)
  return JSON.stringify(SCOPE_KEYS.map((key) => params.getAll(key)))
}

/** One-shot parts of an address: said once by the page that lands on it. */
export const settledQuery = (query: string): string => {
  const params = new URLSearchParams(query)
  for (const key of ['notice', 'error', 'resolve']) params.delete(key)
  return params.toString()
}

type Reading = { query: string; model: SalesModel }

export const createScreenStore = defineStore(
  'crm.sales-screen',
  (props: SalesPageProps, _: undefined, use) => {
    const address: Signal<string> = use.state(settledQuery(props.query))
    const notice: Signal<SalesNotice | null> = use.state(props.model.notice ?? null)
    const refusal: Signal<WriteState | null> = use.state<WriteState | null>(null)
    const company = createContextScope()
    /** One read of the page, never answered for a company the session has left. */
    const read = (path: string, body: unknown, signal: AbortSignal) =>
      company.read(() => postRead(path, body, signal))
    const mirror = use.own(
      createMirror({
        scope: () => `${company.scope()} ${scopeOf(address())}`,
        staleMs: 30_000,
        refetchOn: { reconnect: true },
        // The page keeps form drafts beside the reading; a read never shares objects with them.
        structuralSharing: false,
      }),
    )
    const key = (query: string) => ['crm.sales', salesModelQuery(query) as string] as const
    /** What this page reads for an address: its model, and the rows of a list that adds its own. */
    const reads: Array<(query: string) => MirrorKey> = [key]
    const first = settledQuery(props.query)
    mirror.seed<Reading>(key(first), { query: key(first)[1], model: props.model }, { tags: [SALES_TAG] })
    const reading = mirror.read<readonly ['crm.sales', string], Reading>({
      key: () => key(address()),
      load: async ([, query], { signal }) => ({
        query,
        model: await read(adminSalesRoutes.read(), { query }, signal),
      }),
      parse: (raw) => raw as Reading,
      tags: () => [SALES_TAG],
      keepPrevious: true,
    })
    // The page is drawn for the address its reading answers, so controls never sit over another address's
    // data. A dialog or a tab drawn from the same reading moves at once.
    let answered = first
    const shown: ReadonlySignal<string> = use.derived(() => {
      const asked = address(),
        held = reading.data()
      if (held && held.query === key(asked)[1]) answered = asked
      return answered
    })
    const failure = use.derived(() => {
      if (reading.status() !== 'failed' && !reading.error()) return null
      const error = reading.error()
      return error instanceof SalesReadError ? error.status : 0
    })
    use.connect((lifetime) => mirror.attach(lifetime))
    return {
      address,
      shown,
      said: notice,
      refusal,
      reading,
      mirror,
      read,
      failure,
      /** The company changed and nothing of the new one is here: what the page held is not to be drawn. */
      vacant: use.derived(() => company.moved() && !reading.data()),
      model: use.derived(() => reading.data()?.model ?? props.model),
      readAt: use.derived(() => reading.updatedAt() ?? 0),
      /** The page is still drawn for the address before. */
      stale: use.derived(() => shown() !== address()),
      also: (read: (query: string) => MirrorKey) => void reads.push(read),
      show: use.action((query: string) => {
        // The company first: what the one before answered is dropped, not read again.
        company.follow()
        const next = settledQuery(query)
        for (const read of reads) rereadOnReturn(mirror, read(address.peek()), read(next))
        address.set(next)
      }),
      say: use.action((next: SalesNotice | null) => {
        notice.set(next)
        refusal.set(null)
      }),
      refuse: use.action((state: WriteState | null) => refusal.set(state)),
      /** Reads everything on the page again: a write changed it, or someone else did. */
      refresh: () => {
        company.follow()
        return mirror.invalidate(SALES_TAG)
      },
    }
  },
)
export type ScreenStore = ReturnType<typeof createScreenStore>
export type { MirrorKey }
