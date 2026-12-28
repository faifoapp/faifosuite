import { forgetDraftsOf, forgetSignedOut, SIGN_OUT_EVENT, tellTabs } from './account-drafts.ts'
import { decryptPayload, encryptPayload, importCacheKey } from './cache-crypto.ts'

// One entry for a page bundled outside the backend shell, such as KétChat.
export { type AccountDrafts, forgetSignedOut, forgetStored, openAccountDrafts } from './account-drafts.ts'
export { importCacheKey } from './cache-crypto.ts'
export { onContextChange } from './working-context.ts'

export const APP_CACHE_PREFIX = 'faifosuite-cache:v1:'
export const APP_CACHE_SESSION_PATH = '/admin/cache-session'
const CACHE_STORE_NAME = 'entries'

type EncryptedRecord = {
  id: string
  group: string
  entry: string
  namespace: string
  iv: Uint8Array
  ct: ArrayBuffer
  updatedAt: number
}

// ---- IndexedDB promise wrappers ----------------------------------------------------------------

function requestPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

function openCacheDb(idb: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = idb.open(name, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(CACHE_STORE_NAME)) {
        const store = db.createObjectStore(CACHE_STORE_NAME, { keyPath: 'id' })
        store.createIndex('byUpdatedAt', 'updatedAt')
        db.createObjectStore('revisions')
      }
    }
    let blocked = false
    request.onsuccess = () => {
      if (blocked) request.result.close()
      else resolve(request.result)
    }
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'))
    request.onblocked = () => {
      blocked = true
      reject(new Error('IndexedDB open blocked'))
    }
  })
}

const databaseRegistryPrefix = 'faifosuite:cache-db:'
const registryTtlMs = 7 * 24 * 60 * 60_000
const registryLimit = 32
const cleanupLimit = 4
type CacheMarker = { seenAt: number; attemptedAt: number }
const knownCacheNames = new Map<string, CacheMarker>()

function forgetCacheName(name: string) {
  knownCacheNames.delete(name)
  try {
    globalThis.localStorage.removeItem(databaseRegistryPrefix + name)
  } catch {
    // In-memory markers remain available independently of localStorage.
  }
}

function registeredCacheNames() {
  const names = new Map(knownCacheNames)
  const now = Date.now()
  try {
    const storage = globalThis.localStorage
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)
      if (!key?.startsWith(databaseRegistryPrefix)) continue
      const name = key.slice(databaseRegistryPrefix.length)
      const raw = storage.getItem(key)
      // Version 1 stored a flag. Give it one bounded migration window.
      if (raw === '1') {
        const marker = { seenAt: now, attemptedAt: 0 }
        storage.setItem(key, JSON.stringify(marker))
        names.set(name, marker)
        continue
      }
      try {
        const marker = JSON.parse(raw ?? 'null') as CacheMarker | null
        if (marker && Number.isSafeInteger(marker.seenAt) && Number.isSafeInteger(marker.attemptedAt)) {
          names.set(name, marker)
        }
      } catch {
        // Ignore malformed markers.
      }
    }
  } catch {
    // Current document names are still available.
  }
  const ordered = [...names].sort((a, b) => b[1].seenAt - a[1].seenAt)
  for (const [index, [name, marker]] of ordered.entries()) {
    if (index < registryLimit && now - marker.seenAt < registryTtlMs) continue
    forgetCacheName(name)
    names.delete(name)
  }
  return names
}

function rememberCacheName(name: string, attempting = false) {
  const previous = registeredCacheNames().get(name)
  const now = Date.now()
  const marker = {
    seenAt: attempting && previous ? previous.seenAt : now,
    attemptedAt: attempting ? now : 0,
  }
  knownCacheNames.set(name, marker)
  try {
    globalThis.localStorage.setItem(databaseRegistryPrefix + name, JSON.stringify(marker))
  } catch {
    // Storage can be unavailable independently of IndexedDB.
  }
  registeredCacheNames()
}

async function deleteObsoleteCaches(idb: IDBFactory, candidates: Iterable<string>, active?: string) {
  const markers = registeredCacheNames()
  const names = new Set([...markers.keys(), ...candidates])
  if (active) names.delete(active)
  const oldestAttempt = (name: string) => markers.get(name)?.attemptedAt ?? 0
  const batch = [...names].sort((a, b) => oldestAttempt(a) - oldestAttempt(b)).slice(0, cleanupLimit)
  await Promise.all(batch.map((name) => deleteCacheDb(idb, name)))
}

function deleteCacheDb(idb: IDBFactory, name: string): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    rememberCacheName(name, true)
    try {
      const request = idb.deleteDatabase(name)
      request.onsuccess = () => {
        forgetCacheName(name)
        resolve(true)
      }
      request.onerror = () => resolve(false)
      // A blocked request stays queued. Keep the marker until deletion actually succeeds.
      request.onblocked = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

async function listCacheDbNames(idb: IDBFactory, prefix: string): Promise<string[]> {
  if (typeof idb.databases !== 'function') return []
  try {
    const dbs = await idb.databases()
    return dbs
      .map((entry) => entry.name)
      .filter((name): name is string => typeof name === 'string' && name.startsWith(prefix))
  } catch {
    return []
  }
}

async function readAllRecords(db: IDBDatabase): Promise<EncryptedRecord[]> {
  const tx = db.transaction(CACHE_STORE_NAME, 'readonly')
  const store = tx.objectStore(CACHE_STORE_NAME)
  const done = transactionDone(tx)
  const [result] = await Promise.all([requestPromise(store.getAll()), done])
  return Array.isArray(result) ? (result as EncryptedRecord[]) : []
}

/** The server may first tell the login provider, for 3 seconds at most. */
const SIGN_OUT_MS = 5_000

/**
 * Signs out with `form`, and deletes the drafts of whoever the server says it signed out. The form goes last,
 * for the page the browser lands on; if the first request failed, the form signs out by itself and the next page
 * deletes the drafts.
 */
async function signOutWith(form: HTMLFormElement) {
  try {
    await fetch(form.action, {
      method: 'POST',
      headers: { accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(SIGN_OUT_MS),
    })
  } catch {
    // The form below asks again.
  }
  forgetSignedOut()
  form.submit()
}

/**
 * Listen for the shell's sign-out form (`form[data-ui="signout"]` or any form posting to
 * `/logout` or `/auth/logout`), wipe the local cache at once and sign out.
 */
function watchSignOut(document: Document | undefined, signal: AbortSignal) {
  if (!document) return
  const signOutForm = (element: Element | null): HTMLFormElement | null => {
    const form = element?.closest?.('form')
    if (!form) return null
    if (form.getAttribute('data-ui') === 'signout') return form
    const action = form.getAttribute('action') ?? ''
    return /(?:^|\/)(?:auth\/)?logout(?:[?#]|$)/iu.test(action) ? form : null
  }
  document.addEventListener(
    'submit',
    (event) => {
      const form = signOutForm(event.target as Element | null)
      if (!form) return
      announceAppCacheLogout()
      // Several modules of one page listen; the first one signs out.
      if (event.defaultPrevented) return
      event.preventDefault()
      void signOutWith(form)
    },
    { capture: true, signal },
  )
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element | null
      if (!target?.closest?.('button[type="submit"], button:not([type]), input[type="submit"]')) return
      if (signOutForm(target)) announceAppCacheLogout()
    },
    { capture: true, signal },
  )
}

export type AppCacheSession = {
  partition: string
  cacheKey: string
  company: string
  branch: string | null
  expiresAt?: number
  renewable?: boolean
  /** Whose drafts this session may open (`account-drafts.ts`), and with what. */
  account?: string
  draftOwner?: string
  draftSpace?: string
  draftKey?: string
}

async function fetchAppCacheSession(
  signal: AbortSignal,
  path = APP_CACHE_SESSION_PATH,
): Promise<AppCacheSession | null | undefined> {
  try {
    const response = await fetch(path, {
      signal,
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
    })
    if (response.status === 401) return null
    if (!response.ok) return undefined
    const value = await response.json()
    if (
      typeof value?.partition === 'string' &&
      typeof value.cacheKey === 'string' &&
      typeof value.company === 'string' &&
      (value.expiresAt === undefined || Number.isSafeInteger(value.expiresAt)) &&
      (value.renewable === undefined || typeof value.renewable === 'boolean') &&
      (value.branch === null || typeof value.branch === 'string')
    ) {
      return value
    }
  } catch {
    // Storage stays fenced when the server cannot be reached.
  }
  return undefined
}

export function loadAppCacheSession(
  signal: AbortSignal,
  options?: { path: string },
): Promise<AppCacheSession | null>
/** A recheck distinguishes an unavailable bootstrap (undefined) from an ended session (null). */
export function loadAppCacheSession(
  signal: AbortSignal,
  expectedPartition: string,
): Promise<AppCacheSession | null | undefined>
export async function loadAppCacheSession(
  signal: AbortSignal,
  expected?: string | { path: string },
): Promise<AppCacheSession | null | undefined> {
  const expectedPartition = typeof expected === 'string' ? expected : undefined
  const session = await fetchAppCacheSession(signal, typeof expected === 'object' ? expected.path : undefined)
  if (session === null && expectedPartition !== undefined && !signal.aborted) {
    void expireAppCachePartition(APP_CACHE_PREFIX + expectedPartition)
  }
  return expectedPartition === undefined ? (session ?? null) : session
}

const lifecycleChannel = 'faifosuite-cache:lifecycle'
const expireEvent = 'faifosuite:cache-expire'

async function expireAppCachePartition(databaseName: string, idb = storage({})) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(expireEvent, { detail: databaseName }))
    try {
      const channel = new BroadcastChannel(lifecycleChannel)
      channel.postMessage({ type: 'expire', databaseName })
      channel.close()
    } catch {
      // A peer holding the database also closes it on versionchange.
    }
  }
  if (idb) await deleteCacheDb(idb, databaseName)
}

/** Tells every page of this browser that its reader is signing out: they stop writing, and the cache goes. */
export function announceAppCacheLogout() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(SIGN_OUT_EVENT))
  // The storage event also reaches tabs if BroadcastChannel is unavailable.
  tellTabs()
  try {
    const channel = new BroadcastChannel(lifecycleChannel)
    channel.postMessage({ type: 'logout' })
    channel.close()
  } catch {
    // Storage and the server session remain authoritative.
  }
  void purgeAppCache()
}

/** The owner another tab learned from the server; undefined while it is only signing out. */
function signedOutOwner(value: string | null): string | undefined {
  try {
    const { owner } = JSON.parse(value ?? '')
    return typeof owner === 'string' && owner ? owner : undefined
  } catch {
    return undefined
  }
}

/**
 * Runs `listener` when the reader signs out, here or in another tab; a session that ran out is not one.
 * A tab can write a draft again that the tab signing out has just deleted. So a tab that hears the sign-out
 * stops writing, then deletes the drafts of that owner itself, its own `sessionStorage` included.
 */
export function onAppCacheLogout(listener: () => void, signal: AbortSignal) {
  if (typeof window === 'undefined') return
  window.addEventListener(SIGN_OUT_EVENT, listener, { signal })
  window.addEventListener(
    'storage',
    (event) => {
      if (event.key !== SIGN_OUT_EVENT) return
      listener()
      const owner = signedOutOwner(event.newValue)
      if (owner) forgetDraftsOf(owner)
    },
    { signal },
  )
}

export function installAppCacheSignOut(document: Document, signal: AbortSignal) {
  forgetSignedOut()
  watchSignOut(document, signal)
}

export type AppCachePolicy = {
  namespace: string
  version: number
  ttlMs: number
  maxEntries: number
  maxBytes: number
  /** Optional separate entry limit for a collection within the same projection. */
  collection?: { prefix: string; maxEntries: number }
}

const versionOf = (group: string): unknown => {
  try {
    return (JSON.parse(group) as unknown[])[1]
  } catch {
    return undefined
  }
}

type CacheToken = { generation: number; startedAt: number }

type AppCacheOptions = {
  indexedDB?: IDBFactory | null
  crypto?: Crypto | null
  now?: () => number
  legacyPrefix?: string
  invalidateNamespace?: boolean
  onInvalidate?: (entry?: string) => void
  onEnd?: () => void
}

function storage(options: AppCacheOptions) {
  try {
    return options.indexedDB === undefined ? (globalThis.indexedDB ?? null) : options.indexedDB
  } catch {
    return null
  }
}

async function purgeAppCache(idb = storage({})) {
  if (!idb) return
  await deleteObsoleteCaches(idb, await listCacheDbNames(idb, APP_CACHE_PREFIX))
}

function putBounded(
  db: IDBDatabase,
  record: EncryptedRecord,
  policy: AppCachePolicy,
  token: CacheToken,
): Promise<void> {
  const tx = db.transaction([CACHE_STORE_NAME, 'revisions'], 'readwrite')
  const store = tx.objectStore(CACHE_STORE_NAME)
  const done = transactionDone(tx)
  const revision = tx.objectStore('revisions').get(policy.namespace)
  revision.onsuccess = () => {
    if (typeof revision.result === 'number' && revision.result >= token.startedAt) return
    store.put(record)
    const all = store.getAll()
    all.onsuccess = () => {
      const rows = (all.result as EncryptedRecord[]).sort((a, b) => b.updatedAt - a.updatedAt)
      let bytes = 0
      let entries = 0
      let collectionEntries = 0
      let totalBytes = 0
      for (const row of rows) {
        if (
          !(row.ct instanceof ArrayBuffer) ||
          !(row.iv instanceof Uint8Array) ||
          typeof row.id !== 'string'
        ) {
          store.delete(row.id)
          continue
        }
        const size = row.ct.byteLength + row.iv.byteLength + row.id.length * 2
        totalBytes += size
        if (row.namespace === policy.namespace) {
          const inCollection = policy.collection && row.entry.startsWith(policy.collection.prefix)
          bytes += size
          entries++
          if (inCollection) collectionEntries++
          if (
            entries > policy.maxEntries ||
            bytes > policy.maxBytes ||
            (inCollection && collectionEntries > policy.collection!.maxEntries)
          ) {
            store.delete(row.id)
          }
        }
        if (totalBytes > 32 * 1024 * 1024) store.delete(row.id)
      }
    }
  }
  return done
}

/**
 * One registration per active module scope. Capture before the authoritative read, then use that
 * token to store its projection. Invalidation clears the scope and fences earlier reads.
 * Consumers close the registration and clear its Mirror when the active scope changes.
 */
export function createAppCache(policy: AppCachePolicy, options: AppCacheOptions = {}) {
  const idb = storage(options)
  const now = options.now ?? Date.now
  const lifetime = new AbortController()
  let connection: IDBDatabase | null = null
  let key: CryptoKey | null = null
  let databaseName: string | undefined
  let group: string | undefined
  let generation = 0
  let ended = false
  let closed = false
  let activation: Promise<void> | undefined
  let tail = Promise.resolve()
  let channel: BroadcastChannel | undefined
  let expiresAt: number | undefined
  let renewable = false
  let expiryTimer: ReturnType<typeof setTimeout> | undefined

  const capture = (): CacheToken => ({
    generation,
    startedAt: performance.timeOrigin + performance.now(),
  })
  const current = (token: CacheToken) =>
    !closed && !ended && (expiresAt === undefined || now() < expiresAt) && token.generation === generation
  const closeConnection = () => {
    connection?.close()
    connection = null
    key = null
  }
  const end = () => {
    if (ended || closed) return
    ended = true
    clearTimeout(expiryTimer)
    closeConnection()
    options.onEnd?.()
  }
  const wipe = () => {
    if (ended || closed) return Promise.resolve()
    end()
    return databaseName ? expireAppCachePartition(databaseName, idb) : Promise.resolve()
  }

  if (typeof window !== 'undefined') {
    window.addEventListener(SIGN_OUT_EVENT, endSession, { signal: lifetime.signal })
    window.addEventListener(
      expireEvent,
      (event) => {
        if (databaseName && (event as CustomEvent<string>).detail === databaseName) end()
      },
      { signal: lifetime.signal },
    )
    window.addEventListener(
      'storage',
      (event) => {
        if (event.key === SIGN_OUT_EVENT) endSession()
      },
      { signal: lifetime.signal },
    )
    try {
      channel = new BroadcastChannel(lifecycleChannel)
      channel.onmessage = ({ data }) => {
        if (data?.type === 'logout') endSession()
        if (databaseName && data?.type === 'expire' && data.databaseName === databaseName) end()
        if (
          !ended &&
          !closed &&
          renewable &&
          data?.type === 'deadline' &&
          data.databaseName === databaseName &&
          Number.isSafeInteger(data.expiresAt) &&
          data.expiresAt > (expiresAt ?? 0)
        ) {
          scheduleExpiry(data.expiresAt)
        }
        if (
          data?.type === 'invalidate' &&
          databaseName &&
          data.databaseName === databaseName &&
          (data.group === group || data.namespace === policy.namespace)
        ) {
          generation++
          options.onInvalidate?.(typeof data.entry === 'string' ? data.entry : undefined)
        }
      }
    } catch {
      // The transaction revision still fences writes from other tabs.
    }
  }

  function endSession() {
    void wipe()
  }

  async function checkExpiry() {
    const expected = expiresAt
    const latest = await fetchAppCacheSession(lifetime.signal)
    if (ended || closed || expected !== expiresAt) return
    if (latest === undefined) {
      expiryTimer = setTimeout(() => void checkExpiry(), 15_000)
      return
    }
    if (!latest || APP_CACHE_PREFIX + latest.partition !== databaseName) {
      endSession()
      return
    }
    if (latest.expiresAt !== undefined && latest.expiresAt > now()) {
      setExpiry(latest.expiresAt)
    } else {
      expiryTimer = setTimeout(() => void checkExpiry(), 15_000)
    }
  }

  function scheduleExpiry(deadline: number) {
    expiresAt = deadline
    clearTimeout(expiryTimer)
    const expire = () => {
      const remaining = deadline - now()
      if (remaining > 0) {
        expiryTimer = setTimeout(expire, Math.min(remaining, 2_147_483_647))
        return
      }
      if (renewable) void checkExpiry()
      else endSession()
    }
    // Let the server pass its deadline before checking a rolling cookie session.
    expiryTimer = setTimeout(
      expire,
      Math.max(0, Math.min(deadline - now() + (renewable ? 250 : 0), 2_147_483_647)),
    )
  }

  function setExpiry(deadline: number | undefined) {
    if (ended || closed || deadline === undefined || deadline <= (expiresAt ?? 0)) return
    scheduleExpiry(deadline)
    if (renewable && databaseName) channel?.postMessage({ type: 'deadline', databaseName, expiresAt })
  }

  function activate(
    session: AppCacheSession | null,
    scope: readonly (string | null)[],
    restore: (entry: string, value: unknown) => void,
    legacyDatabaseName?: string,
  ): Promise<void> {
    if (activation) return activation
    const token = capture()
    activation = (async () => {
      const cryptoApi = options.crypto === undefined ? globalThis.crypto : options.crypto
      if (!session || !current(token)) return
      databaseName = APP_CACHE_PREFIX + session.partition
      renewable = session.renewable === true
      setExpiry(session.expiresAt)
      group = JSON.stringify([policy.namespace, policy.version, session.company, session.branch, ...scope])
      if (!idb || !cryptoApi?.subtle || !current(token)) return
      const [names, legacy, importedKey] = await Promise.all([
        listCacheDbNames(idb, APP_CACHE_PREFIX),
        options.legacyPrefix ? listCacheDbNames(idb, options.legacyPrefix) : Promise.resolve<string[]>([]),
        importCacheKey(session.cacheKey, cryptoApi.subtle),
      ])
      if (!current(token) || !importedKey) return
      if (legacyDatabaseName) legacy.unshift(legacyDatabaseName)
      await deleteObsoleteCaches(idb, [...legacy, ...names], databaseName)
      if (!current(token)) return

      rememberCacheName(databaseName)
      const db = await openCacheDb(idb, databaseName)
      if (!current(token)) {
        db.close()
        if (ended) await deleteCacheDb(idb, databaseName)
        return
      }
      rememberCacheName(databaseName)
      connection = db
      key = importedKey
      db.onversionchange = end
      const expired = []
      for (const row of await readAllRecords(db)) {
        if (!current(token)) break
        if (row.namespace === policy.namespace && versionOf(row.group) !== policy.version) {
          // Another version kept other fields: what it stored is not left behind.
          expired.push(row)
          continue
        }
        if (
          row.group !== group ||
          row.namespace !== policy.namespace ||
          row.id !== JSON.stringify([databaseName, group, row.entry])
        )
          continue
        if (now() - row.updatedAt >= policy.ttlMs) {
          expired.push(row)
          continue
        }
        try {
          const value = await decryptPayload(
            importedKey,
            JSON.stringify([row.id, row.updatedAt]),
            row,
            cryptoApi,
          )
          if (current(token)) restore(row.entry, value)
        } catch {
          expired.push(row)
        }
      }
      for (const row of expired) {
        if (connection !== db || !current(token)) break
        // A concurrent tab may have already replaced the expired/corrupt record.
        const tx = db.transaction(CACHE_STORE_NAME, 'readwrite')
        const store = tx.objectStore(CACHE_STORE_NAME)
        const done = transactionDone(tx)
        const existing = store.get(row.id)
        existing.onsuccess = () => {
          if (existing.result?.updatedAt === row.updatedAt) store.delete(row.id)
        }
        await done
      }
    })().catch(() => {
      // Projection restoration is optional when the browser denies or fails storage.
    })
    return activation
  }

  function write(entry: string, value: unknown, token = capture()): Promise<void> {
    const run = async () => {
      await activation
      const db = connection
      const activeKey = key
      const cryptoApi = options.crypto === undefined ? globalThis.crypto : options.crypto
      if (!current(token) || !group || !db || !activeKey || !cryptoApi?.subtle) return
      const id = JSON.stringify([databaseName, group, entry])
      const updatedAt = now()
      const encrypted = await encryptPayload(activeKey, JSON.stringify([id, updatedAt]), value, cryptoApi)
      if (!current(token) || connection !== db) return
      if (encrypted.ct.byteLength + encrypted.iv.byteLength + id.length * 2 > policy.maxBytes) return
      await putBounded(
        db,
        {
          id,
          group,
          entry,
          namespace: policy.namespace,
          ...encrypted,
          updatedAt,
        },
        policy,
        token,
      )
    }
    tail = tail.then(run).catch(() => {})
    return tail
  }

  /** Removes one entry, those a filter selects, or all of this scope, and fences the reads before it. */
  async function invalidate(entry?: string | ((entry: string) => boolean), broadcast = true) {
    generation++
    const select = typeof entry === 'function' ? entry : undefined
    const removed: string[] = []
    const db = connection
    try {
      if (db && group) {
        const revision = capture().startedAt
        const tx = db.transaction([CACHE_STORE_NAME, 'revisions'], 'readwrite')
        const done = transactionDone(tx)
        tx.objectStore('revisions').put(revision, policy.namespace)
        const cursor = tx.objectStore(CACHE_STORE_NAME).openCursor()
        cursor.onsuccess = () => {
          const row = cursor.result
          if (!row) return
          const matches = options.invalidateNamespace
            ? row.value.namespace === policy.namespace
            : row.value.group === group
          if (matches && (select?.(row.value.entry) ?? (entry === undefined || row.value.entry === entry))) {
            row.delete()
            removed.push(row.value.entry)
          }
          row.continue()
        }
        await done
      }
    } catch {
      // In-memory invalidation and revalidation continue if persistence fails.
    } finally {
      if (broadcast && !closed && group)
        for (const name of select ? removed : [entry])
          channel?.postMessage({
            type: 'invalidate',
            databaseName,
            group,
            namespace: options.invalidateNamespace ? policy.namespace : undefined,
            entry: name,
          })
    }
  }

  return {
    activate,
    capture,
    setExpiry,
    endSession,
    write,
    invalidate,
    wipe,
    name: () => (connection ? (databaseName ?? null) : null),
    close() {
      closed = true
      clearTimeout(expiryTimer)
      lifetime.abort()
      channel?.close()
      closeConnection()
    },
  }
}
