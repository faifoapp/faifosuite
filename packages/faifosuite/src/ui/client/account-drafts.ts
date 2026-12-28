// Text a reader typed and has not sent, kept on the machine under an owner the server names. A session
// that runs out leaves it there, for the same reader to find again; their own sign-out deletes it.
//
// It is stored encrypted. The server gives the key of an account only to a live session of that account
// (`/admin/cache-session`), and gives the same one after the next sign-in; the page holds it in memory. So
// nobody else at the machine can read a draft, from the storage or on the sign-in page.
import { decryptPayload, encryptPayload, importCacheKey } from './cache-crypto.ts'

const PREFIX = 'faifosuite:draft:'
/** Tried before a draft is promised to be kept: encryption finishes only after the caller went on. */
const ROOM = 'faifosuite:draft-room'

export type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type AccountDrafts = DraftStorage & {
  account: string
  /** Reads and writes nothing more, a write under way included. */
  close(): void
}

/** `localStorage` outlives the tab and is shared by all of them; `sessionStorage` ends with its tab. */
type Kept = 'localStorage' | 'sessionStorage'
const storageOf = (kept: Kept): Storage | null => {
  try {
    return (globalThis as Partial<Record<Kept, Storage>>)[kept] ?? null
  } catch {
    return null
  }
}

const ownedBy = (owner: string) => `${PREFIX}${owner}:`

const storedKeys = (storage: Storage): string[] =>
  Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter((key) => key !== null)

const toText = (bytes: Uint8Array) => {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}
const toBytes = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
const IV_BYTES = 12
/** The length of `value` once stored: the IV and the tag beside the text, in base64. */
const storedLength = (value: string) =>
  Math.ceil((new TextEncoder().encode(JSON.stringify(value)).length + IV_BYTES + 16) / 3) * 4

/**
 * The drafts of the account `session` was given to, read by name. `null` when the session carries no key or
 * the browser cannot encrypt: nothing is kept then, rather than kept in clear.
 *
 * Reading is immediate, from memory; a write reaches the storage a moment later. `setItem` throws when the
 * storage has no room for it.
 */
export const openAccountDrafts = async (
  session: { account?: string; draftOwner?: string; draftSpace?: string; draftKey?: string },
  kept: Kept = 'localStorage',
): Promise<AccountDrafts | null> => {
  // Before anything of this reader is opened: the last sign-out may have had no page to delete for it.
  forgetSignedOut()
  const { account, draftOwner, draftSpace, draftKey } = session
  const storage = storageOf(kept)
  const cryptoApi = globalThis.crypto
  if (!storage || !cryptoApi?.subtle || !account || !draftOwner || !draftSpace || !draftKey) return null
  const key = await importCacheKey(draftKey, cryptoApi.subtle)
  if (!key) return null

  // One owner may have an account in several tenants, each with its own key.
  const own = `${ownedBy(draftOwner)}${draftSpace}:`
  const boundTo = (name: string) => JSON.stringify([draftSpace, name])
  const values = new Map<string, string>()
  // The last change of each name wins, however long its encryption took.
  const versions = new Map<string, number>()
  const change = (name: string) => {
    const version = (versions.get(name) ?? 0) + 1
    versions.set(name, version)
    return () => !closed.signal.aborted && versions.get(name) === version
  }
  const closed = new AbortController()

  const read = async (name: string, stored: string): Promise<string | undefined> => {
    try {
      const bytes = toBytes(stored)
      const value = await decryptPayload<unknown>(
        key,
        boundTo(name),
        { iv: bytes.slice(0, IV_BYTES), ct: bytes.slice(IV_BYTES).buffer },
        cryptoApi,
      )
      return typeof value === 'string' ? value : undefined
    } catch {
      return undefined
    }
  }
  const write = async (name: string, value: string) => {
    const last = change(name)
    try {
      const { iv, ct } = await encryptPayload(key, boundTo(name), value, cryptoApi)
      const bytes = new Uint8Array(iv.length + ct.byteLength)
      bytes.set(iv)
      bytes.set(new Uint8Array(ct), iv.length)
      if (last()) storage.setItem(own + name, toText(bytes))
    } catch {
      if (last()) values.delete(name)
    }
  }

  // Another tab of the same reader writes the same drafts; a tab's own storage has no other writer.
  if (kept === 'localStorage')
    globalThis.addEventListener?.(
      'storage',
      async ({ key: changed, newValue }) => {
        if (changed === null) return values.clear()
        if (!changed.startsWith(own)) return
        const name = changed.slice(own.length)
        const last = change(name)
        const value = newValue === null ? undefined : await read(name, newValue)
        if (!last()) return
        if (value === undefined) values.delete(name)
        else values.set(name, value)
      },
      { signal: closed.signal },
    )
  await Promise.all(
    storedKeys(storage)
      .filter((stored) => stored.startsWith(own))
      .map(async (stored) => {
        const name = stored.slice(own.length)
        const last = change(name)
        const value = await read(name, storage.getItem(stored) ?? '')
        if (!last()) return
        if (value !== undefined) values.set(name, value)
        // Not written with this account's key: nobody will ever read it.
        else storage.removeItem(stored)
      }),
  )

  return {
    account,
    getItem: (name) => (closed.signal.aborted ? null : (values.get(name) ?? null)),
    setItem(name, value) {
      if (closed.signal.aborted) return
      storage.setItem(ROOM, 'x'.repeat(storedLength(value)))
      storage.removeItem(ROOM)
      values.set(name, value)
      void write(name, value)
    },
    removeItem(name) {
      if (closed.signal.aborted) return
      change(name)
      values.delete(name)
      storage.removeItem(own + name)
    },
    close() {
      closed.abort()
      values.clear()
    },
  }
}

/** Deletes every key `chosen` picks, of this machine and of this tab. */
export const forgetStored = (chosen: (key: string) => boolean): void => {
  for (const kept of ['localStorage', 'sessionStorage'] as const) {
    const storage = storageOf(kept)
    if (!storage) continue
    try {
      for (const key of storedKeys(storage)) if (chosen(key)) storage.removeItem(key)
    } catch {
      // A storage that refuses to be read shows nothing to the next reader either.
    }
  }
}

export const forgetDraftsOf = (owner: string): void => forgetStored((key) => key.startsWith(ownedBy(owner)))

/** Heard by the other tabs through the `storage` event; the value names the owner once the server said it. */
export const SIGN_OUT_EVENT = 'faifosuite:cache-logout'
export const tellTabs = (owner?: string): void => {
  try {
    const at = performance.timeOrigin + performance.now()
    globalThis.localStorage.setItem(SIGN_OUT_EVENT, JSON.stringify({ at, owner }))
    globalThis.localStorage.removeItem(SIGN_OUT_EVENT)
  } catch {
    // The other tabs still meet the ended session at their next request.
  }
}

/**
 * Deletes the drafts of every reader whose session the server ended, as its answers say in one cookie each
 * (`draft-owner.ts`). Nothing else says whose they are: a form can be older than the session it ends.
 */
export const forgetSignedOut = (): void => {
  if (typeof document === 'undefined') return
  for (const [, owner = ''] of (document.cookie ?? '').matchAll(
    /(?:^|;\s*)faifosuite_signed_out_([\w-]{43})=/gu,
  )) {
    forgetDraftsOf(owner)
    // biome-ignore lint/suspicious/noDocumentCookie: read and removed in one step, on every browser
    document.cookie = `faifosuite_signed_out_${owner}=; Path=/; SameSite=Lax; Max-Age=0`
    tellTabs(owner)
  }
}
