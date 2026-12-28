// Who a draft kept in a browser belongs to (`ui/client/account-drafts.ts`), and how a server tells the browser
// which owner has signed out. Only the server that ends a session knows whose it was: the page may be an older
// reader's, and two tenants may each have an account of the same name.
import { createHash, createHmac, randomBytes } from 'node:crypto'
import type { Route, ServeContext } from '@faifoapp/ketjs'

type Request = Parameters<Route>[1]

const processSecret = randomBytes(32)

/** One value per purpose and scope that nobody without the deployment's secret can work out. */
export const deriveForBrowser = (ctx: ServeContext, purpose: string, scope: unknown[]): string =>
  createHmac('sha256', ctx.config.secret || processSecret)
    .update(JSON.stringify([purpose, ...scope]))
    .digest('base64url')

/** One account of one tenant; `gatewayTenant` is '' for a session of the deployment itself. */
export const accountScope = (
  ctx: ServeContext,
  url: URL,
  req: Request,
  userId: string,
  gatewayTenant = '',
): unknown[] => [ctx.deploymentName, ctx.tenantKeyOf(url, req), gatewayTenant, userId]

/** Behind the tenant gateway: one person in every tenant, for the gateway signs them out of all at once. */
export const gatewayDraftOwner = (subject: string): string =>
  createHash('sha256').update(subject).digest('base64url')

/** Without a gateway: the account of the session. */
export const accountDraftOwner = (ctx: ServeContext, account: unknown[]): string =>
  deriveForBrowser(ctx, 'faifosuite-draft-owner-v1', account)

/**
 * Sent with the answer that ends a session. A page reads it and deletes the drafts of this owner: the page that
 * signs out, or the next one of this browser when that page could not. Each owner has a cookie of their own, so
 * a second sign-out before that page does not replace the first. The tenant gateway sends the same cookie.
 */
export const signedOutCookie = (owner: string): string =>
  `faifosuite_signed_out_${owner}=1; Path=/; SameSite=Lax; Max-Age=31536000`
