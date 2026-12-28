// A collection's three islands on its page, the words they share, and the route that
// reads them (design system: "Collections are client islands"; the islands are
// ../../ui/client/row-list-island.tsx, the read ./row-list-read.ts).
//
// The read is a module route rather than a `/_ket/fn` function: it answers with what the
// list's own route may already call for this viewer (`user.listRoles`, say), so a list is
// readable by exactly the people who could open its page, with no grant of its own.
import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import type { RowListAnswer } from './row-list-read.ts'

type Req = Parameters<Route>[1]

export { rowListIslands } from '../../ui/row-list-islands.ts'
export { rowListLabels } from '../../ui/row-list-labels.ts'

const MAX_READ_BYTES = 16 * 1024

/** No Origin is a non-browser caller; a browser names one on every request that could be forged. */
const crossSite = (req: Req): boolean => {
  if (req.headers['sec-fetch-site'] === 'cross-site') return true
  const origin = req.headers.origin
  if (typeof origin !== 'string' || !origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

const readHref = async (req: Req): Promise<unknown> => {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const value = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string)
    size += value.length
    if (size > MAX_READ_BYTES) return undefined
    chunks.push(value)
  }
  try {
    return (JSON.parse(Buffer.concat(chunks).toString('utf8')) as { href?: unknown }).href
  } catch {
    return undefined
  }
}

const answered = (status: number, value: unknown) => ({
  ...json(value, { status }),
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
})

/**
 * The route a collection's islands read through: a same-origin POST of `{ href }`, the
 * list's URL. `read` answers one page for it, `null` when the viewer may not read the list
 * (403, which the island shows as denied), or `undefined` for a URL that is not the list's.
 */
export const rowListReadRoute =
  (
    read: (ctx: ServeContext, url: URL, req: Req, href: unknown) => Promise<RowListAnswer | null | undefined>,
  ): ((ctx: ServeContext) => Route) =>
  (ctx) =>
  async (url, req) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req)) return answered(403, { ok: false })
    const answer = await read(ctx, url, req, await readHref(req))
    if (answer === null) return answered(403, { ok: false })
    if (answer === undefined) return answered(400, { ok: false })
    return answered(200, { ok: true, value: answer })
  }
