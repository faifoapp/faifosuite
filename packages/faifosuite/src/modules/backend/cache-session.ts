import { json, type Route, type ServeContext, withHeaders } from '@faifoapp/ketjs'
import { accountDraftOwner, accountScope, deriveForBrowser, gatewayDraftOwner } from '../../draft-owner.ts'

type Request = Parameters<Route>[1]
type GatewaySession = { tenant: string; session: string; expiresAt?: number; subject?: string }
const gatewaySessions = new WeakMap<Request, GatewaySession>()

/**
 * Called only by the host after verifying the gateway and resolving the local staff identity. `subject` is who
 * the gateway signed in, the same person in each of its tenants.
 */
export function bindAppCacheGatewaySession(
  req: Request,
  tenant: string,
  session: string,
  expiresAt?: number,
  subject?: string,
) {
  if (tenant && session) {
    gatewaySessions.set(req, {
      tenant,
      session,
      expiresAt: Number.isSafeInteger(expiresAt) ? expiresAt : undefined,
      subject,
    })
  }
}

export const appCacheSession =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    const headers = { 'cache-control': 'no-store', 'cross-origin-resource-policy': 'same-origin' }
    if (req.method !== 'GET') return withHeaders(json(null, { status: 405 }), { ...headers, allow: 'GET' })
    if (req.headers['sec-fetch-site'] === 'cross-site') {
      return withHeaders(json(null, { status: 403 }), headers)
    }
    const identity = await ctx.requestIdentityOf(url, req)
    if (!identity?.company) return withHeaders(json(null, { status: 401 }), headers)

    const gateway = identity.origin === 'request' ? gatewaySessions.get(req) : undefined
    const session = gateway?.session ?? (identity.origin === 'session' ? identity.sessionId : null)
    if (!session) return withHeaders(json(null), headers)
    const cookie =
      identity.origin === 'session' ? await (await ctx.sessionsOf(url, req))?.store.read(session) : undefined
    if (identity.origin === 'session' && !cookie) return withHeaders(json(null, { status: 401 }), headers)
    const expiresAt = gateway?.expiresAt ?? cookie?.expiresAt
    if (expiresAt !== undefined && expiresAt <= Date.now()) {
      return withHeaders(json(null, { status: 401 }), headers)
    }

    const account = accountScope(ctx, url, req, identity.userId, gateway?.tenant)
    const partition = [...account, identity.securityVersion ?? 0, session]
    const derive = (purpose: string, scope: unknown[] = partition) => deriveForBrowser(ctx, purpose, scope)

    return withHeaders(
      json({
        partition: derive('faifosuite-cache-partition-v1'),
        cacheKey: derive('faifosuite-cache-key-v1'),
        company: identity.company,
        branch: identity.branch ?? null,
        expiresAt,
        renewable: Boolean(cookie),
        // Unsent text outlives the session, for the same account to read after the next sign-in.
        account: identity.userId,
        draftOwner: gateway?.subject ? gatewayDraftOwner(gateway.subject) : accountDraftOwner(ctx, account),
        draftSpace: derive('faifosuite-draft-space-v1', account),
        draftKey: derive('faifosuite-draft-key-v1', account),
      }),
      headers,
    )
  }
