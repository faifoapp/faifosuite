import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { policyContext } from './context.ts'
import { POLICY_PATH } from './paths.ts'
import { policyRead } from './read.ts'
import { policiesPageView } from './shell.tsx'

const policyList =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('sale.listInvoicePolicies', url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'sale_backend.policy.title',
      view: policiesPageView,
      prepare: () => ({ href: url.href }),
    })
  }

export const policyRoutes = {
  [POLICY_PATH]: policyList,
  [`${POLICY_PATH}/read`]: policyRead,
  [`${POLICY_PATH}/{id}/context`]: policyContext,
}
