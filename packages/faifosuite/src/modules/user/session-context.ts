import { KetError, callFn } from '@faifoapp/ketjs'
import type { SessionContext, SessionResolveContext } from '@faifoapp/ketjs'
import { COMPANY_CHANGED, DRAWN_COMPANY_COOKIE, DRAWN_COMPANY_HEADER } from '../../ui/drawn-company.ts'

/** Requests that decide the session itself: they have to work from a page of any company. */
const SESSION_PATHS = new Set(['/admin/context', '/flow/context', '/login', '/logout'])
const FUNCTION_PATH = '/_ket/fn/'

const decoded = (value: string): string => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** The company the page behind a request was drawn for, when the page names one. */
const drawnCompanyOf = (req: SessionResolveContext['req']): string => {
  const header = req.headers[DRAWN_COMPANY_HEADER]
  if (header !== undefined) return decoded(String(header))
  // Only a form the browser posts by itself needs the cookie; a page's own requests carry the header.
  if (req.headers['sec-fetch-mode'] !== 'navigate') return ''
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=')
    if (name === DRAWN_COMPANY_COOKIE) return decoded(value ?? '')
  }
  return ''
}

/**
 * Refuses a write from a page drawn for another company than the session works in now (T-73): another tab
 * changed it, and the write would land in a company its reader is not looking at. The page's word is only
 * compared, never used. A request that names no company, such as one of an API client or an agent, passes.
 */
const refuseOtherCompany = (
  { manifest, req, url }: Pick<SessionResolveContext, 'manifest' | 'req' | 'url'>,
  company: string | null,
): void => {
  if (req.method === 'GET' || req.method === 'HEAD' || SESSION_PATHS.has(url.pathname)) return
  const drawn = drawnCompanyOf(req)
  if (!drawn || drawn === company) return
  if (url.pathname.startsWith(FUNCTION_PATH)) {
    const effects = manifest.functions[decoded(url.pathname.slice(FUNCTION_PATH.length))]?.effects
    // A function that only reads is asked by POST too.
    if (effects && !effects.some((effect) => /^(write|enqueue):/.test(effect))) return
  }
  throw new KetError({
    code: 'E_CONFLICT',
    module: COMPANY_CHANGED,
    message: 'The page was drawn for another company than the one the session works in now',
    hint: 'Reload the page and send the change again',
  })
}

/**
 * Rebuild the session's scope from live rows on every request.
 *
 * The cookie is a cache of the user's last selection, never the authority for
 * membership or active state. Revoking a company/branch or archiving either one
 * therefore takes effect on the next request on every pod.
 */
export const resolveUserSession = async ({
  adapter,
  manifest,
  record,
  req,
  url,
}: SessionResolveContext): Promise<SessionContext | null> => {
  const result = await callFn(
    'user.resolveSessionContext',
    {
      userId: record.userId,
      companyId: record.company,
      branchId: record.branch,
      companies: record.companies,
      branches: record.branches,
      securityVersion: record.securityVersion,
    },
    {
      adapter,
      manifest,
      actor: record.userId,
      scope: {
        company: record.company,
        companies: record.companies,
        branch: record.branch,
        branches: record.branches,
      },
    },
  )
  const value = result.value as { ok?: boolean; context?: SessionContext }
  if (!value.ok || !value.context) return null
  refuseOtherCompany({ manifest, req, url }, value.context.company)
  return value.context
}
