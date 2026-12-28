// One way to keep a projection of what the server answered. Nothing kept is offered, and nothing new is
// kept, until the server has confirmed for this very read who asks, in which session, company and branch,
// and that they may read the record or list. What each screen keeps, and what makes it stale, is its own.
import { createMirror } from '@faifoapp/ketjs-view'
import {
  createAppCache,
  installAppCacheSignOut,
  loadAppCacheSession,
  type AppCachePolicy,
} from './app-cache.ts'
import { lastRecordChange, onRecordChangeElsewhere } from './record-changes.ts'
import {
  recordContextRequestHref,
  type RecordContextEnvelope,
  type RecordPageRuntime,
} from './record-runtime.tsx'
import { contextChanges } from './working-context.ts'

type Entry = { value: unknown; expiresAt: number }
export type ScopedCacheLoss = 'mutation' | 'session' | 'scope'

type ScopedCacheOptions = {
  policy: AppCachePolicy
  lifetime: AbortSignal
  /** The address the page was opened with; one that names another scope keeps nothing. */
  source: URL
  locale: string
  /** Changes of these records drop everything kept. */
  own: (kind?: string) => boolean
  /** Records of other screens the projection depends on, also when they change on another page or tab. */
  related?: (kind: string) => boolean
  /** Told when what is shown must be read again; a cache without it only stops keeping. */
  changed?: (reason: ScopedCacheLoss) => void
}

const named = (source: URL, key: 'company' | 'branch', current: string | null) =>
  source.searchParams.getAll(key).length > 1 ||
  (source.searchParams.has(key) && source.searchParams.get(key) !== current)

export function createScopedCache(options: ScopedCacheOptions) {
  const { policy, lifetime, source, own, related, changed } = options
  let epoch = 0
  let ended = false
  let activated = false
  let latestScope: Awaited<ReturnType<typeof loadAppCacheSession>>
  let mirror = createMirror()
  const forget = () => {
    mirror.dispose()
    mirror = createMirror()
  }
  const reset = () => {
    epoch++
    forget()
  }
  const disk = createAppCache(policy, {
    invalidateNamespace: true,
    onInvalidate() {
      reset()
      if (!ended) changed?.('mutation')
    },
    onEnd() {
      ended = true
      reset()
      changed?.('session')
    },
  })
  let invalidation = Promise.resolve()
  const ready = loadAppCacheSession(lifetime).then(async (session) => {
    if (!session || lifetime.aborted || ended) return null
    const otherScope =
      source.searchParams.has('companies') ||
      source.searchParams.has('branches') ||
      named(source, 'company', session.company) ||
      named(source, 'branch', session.branch)
    const changedAt = related ? lastRecordChange(related) : 0
    let outdated = false
    await disk.activate(session, [options.locale], (key, raw) => {
      const entry = raw as Entry | null
      if (!entry || !Number.isSafeInteger(entry.expiresAt)) return
      if (entry.expiresAt - policy.ttlMs <= changedAt) outdated = true
      else if (!otherScope && epoch === 0 && entry.expiresAt > Date.now()) mirror.seed(['kept', key], entry)
    })
    activated = true
    if (outdated) invalidation = disk.invalidate()
    return otherScope ? null : session
  })
  const invalidate = (broadcast = true) => {
    reset()
    invalidation = activated
      ? disk.invalidate(undefined, broadcast)
      : ready.then(() => disk.invalidate(undefined, broadcast))
    return invalidation
  }
  installAppCacheSignOut(document, lifetime)
  document.addEventListener(
    'faifo:records-changed',
    (event) => {
      const kind = (event as CustomEvent<{ kind?: string } | null>).detail?.kind
      if (own(kind) || (kind && related?.(kind))) void invalidate()
    },
    { capture: true, signal: lifetime },
  )
  if (related) {
    let known = lastRecordChange(related)
    onRecordChangeElsewhere(() => {
      const at = lastRecordChange(related)
      if (at <= known) return
      known = at
      void invalidate()
    }, lifetime)
  }
  lifetime.addEventListener(
    'abort',
    () => {
      ended = true
      reset()
      mirror.dispose()
      // A mutation can navigate away while its IDB invalidation is still committing.
      void invalidation.finally(disk.close)
    },
    { once: true },
  )

  /**
   * One read of the server beside what is kept for it. `proof` is the address that confirms this reader may
   * have this answer now; `preview` is offered at most once, and only while the read is still open.
   */
  function read<Projection>(
    key: string | Promise<string | null>,
    proof: URL,
    signal: AbortSignal,
    preview: (value: Projection) => void,
  ) {
    const stamp = epoch
    const token = disk.capture()
    let pending = true
    const current = () => !signal.aborted && !lifetime.aborted && !ended && stamp === epoch
    // The scope is proven once, for the company of this moment. An answer read again after another tab
    // changed the company is the reader's to show, but not this scope's to keep.
    const changes = contextChanges()
    const sameCompany = () => changes === contextChanges()
    const grant = loadAppCacheSession(AbortSignal.any([lifetime, signal]), { path: proof.href })
    const scope = Promise.all([ready, grant, key]).then(([session, proven, name]) => {
      if (!current() || !session || !proven || !name) return null
      const previous = latestScope ?? session
      if (
        proven.partition !== previous.partition ||
        proven.company !== previous.company ||
        proven.branch !== previous.branch
      ) {
        // The page was mounted under the previous defaults. Discard that scope and let the mounted
        // view read the authoritative source again.
        latestScope = proven
        if (changed) {
          reset()
          changed('scope')
        } else forget()
        return null
      }
      return latestScope ? null : name
    })
    void scope.then((name) => {
      if (!name || !pending || !current() || !sameCompany()) return
      const entry = mirror.peek<Entry>(['kept', name])
      if (entry && entry.expiresAt > Date.now()) preview(entry.value as Projection)
    })
    return {
      current,
      finish(projection?: Projection | null) {
        pending = false
        if (!projection || !current() || !sameCompany()) return
        void scope.then(async (name) => {
          await invalidation
          if (!name || !current() || !sameCompany()) return
          const entry = { value: projection, expiresAt: Date.now() + policy.ttlMs }
          mirror.seed(['kept', name], entry)
          await disk.write(name, entry, token)
        })
      },
    }
  }

  return { read, invalidate, ended: () => ended, epoch: () => epoch }
}

type ContextRead<Data> = RecordPageRuntime<Data>['read']
export type RecordContextCacheReader<Data> = (
  source: ContextRead<Data>,
  ...args: Parameters<ContextRead<Data>>
) => ReturnType<ContextRead<Data>>

/** The kept heading of a record page, whose `…/cache-session` stands beside its `…/context`. */
export function createRecordContextCache<Data, Projection>(
  options: Omit<ScopedCacheOptions, 'changed'> & {
    project: (envelope: RecordContextEnvelope<Data>) => Projection | null
    preview: (projection: Projection) => RecordContextEnvelope<Data>
  },
): { read: RecordContextCacheReader<Data> } {
  const cache = createScopedCache(options)
  const read: RecordContextCacheReader<Data> = async (source, route, signal, query, offer) => {
    const href = recordContextRequestHref(route, location.href, query)
    const request = AbortSignal.any([signal, options.lifetime])
    const proof = new URL(href)
    if (proof.pathname.endsWith('/new/context')) return source(href, request)
    proof.pathname = proof.pathname.replace(/\/context$/, '/cache-session')
    const ticket = cache.read<Projection>(href, proof, request, (kept) => offer?.(options.preview(kept)))
    try {
      let result = await source(href, request)
      request.throwIfAborted()
      if (!ticket.current()) {
        const epoch = cache.epoch()
        result = await source(href, request)
        request.throwIfAborted()
        if (cache.epoch() !== epoch) return { ok: false, status: 409, issues: [], message: null }
      }
      if (result.ok && result.value) ticket.finish(options.project(result.value))
      else if (result.ok || [401, 403, 404].includes(result.status ?? 0)) void cache.invalidate()
      return result
    } finally {
      ticket.finish()
    }
  }
  return { read }
}
