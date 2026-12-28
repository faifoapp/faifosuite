import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { resultErrors, type AnyRow } from '../../../backend/screen.ts'
import { branchChoices, crossSite } from '../../../hr_backend/screens/shared/request.ts'
import { CREDENTIAL_ISSUES, credentialIssue, CREDENTIALS_PATH, type CredentialIssue } from './paths.ts'
import { credentialsPageView, type CredentialFormData, type CredentialsPageData } from './shell.tsx'
import { inScope } from '../../../../ui/scope.ts'

const OPTIONS = 'attendance.credential.manageOptions'

const issuePath = (url: URL, issue: CredentialIssue): string =>
  inScope(url, `${CREDENTIALS_PATH}?issue=${issue}`)
const refusal = (field: string, code: string) => ({ ok: false, errors: [{ field, code }] })
const validRequestKey = (value: string | undefined): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{8,200}$/u.test(value)

/**
 * A kiosk or QR secret is answered once, by the POST that issued it. `manageOptions` is the public
 * permission boundary; the functions that make a secret stay internal, so none of them ever has a
 * general HTTP address.
 */
const credentialsRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (req.method === 'POST' && crossSite(req)) return text('Forbidden', { status: 403 })
    if (!(await ctx.allows(OPTIONS, url, req))) return text('Forbidden', { status: 403 })
    const asked = url.searchParams.get('issue')
    let issue = credentialIssue(asked)
    if (asked && !issue) return text('not found', { status: 404 })
    const { branch } = await ctx.scopeOf(url, req)
    let result: unknown = { ok: true }
    let values: CredentialFormData['values'] = {}
    let secret: CredentialsPageData['secret'] = null

    if (req.method === 'POST') {
      const form = await readForm(req)
      const posted = credentialIssue(form.action)
      if (!posted || (issue && issue !== posted)) return text('invalid action', { status: 400 })
      issue = posted
      const { employeeId, name, requestKey } = form
      values = { employeeId, name, requestKey }
      if (issue !== 'pin' && !validRequestKey(requestKey))
        result = refusal('requestKey', 'attendance.error.invalid')
      else if (issue === 'kiosk' && !branch) result = refusal('branchId', 'attendance.error.branch')
      else if (issue === 'kiosk')
        result = await ctx.callUnchecked(
          'attendance.kiosk.manageIssue',
          { id: requestKey, name, branchId: branch },
          url,
          req,
        )
      else if (issue === 'pin')
        result = await ctx.callUnchecked(
          'attendance.credential.managePin',
          { employeeId, pin: form.pin },
          url,
          req,
        )
      else
        result = await ctx.callUnchecked(
          'attendance.credential.manageQr',
          { employeeId, requestKey },
          url,
          req,
        )
      if ((result as { ok?: boolean }).ok) {
        if (issue === 'pin') return seeOther(inScope(url, `${CREDENTIALS_PATH}?result=pin-saved`))
        const value = String((result as { secret?: unknown }).secret ?? '')
        if (value) secret = { issue, value }
        else result = refusal('requestKey', 'attendance.error.invalid')
      }
    }

    return adminClientPage(ctx, url, req, {
      title: 'attendance_backend.credentials.title',
      active: CREDENTIALS_PATH,
      view: credentialsPageView,
      words: ['attendance_backend.'],
      prepare: async (_): Promise<CredentialsPageData> => ({
        actions: CREDENTIAL_ISSUES.filter((item) => item !== 'kiosk' || branch).map((item) => ({
          issue: item,
          href: issuePath(url, item),
        })),
        closeHref: inScope(url, CREDENTIALS_PATH),
        pinSaved: url.searchParams.get('result') === 'pin-saved',
        secret,
        form:
          issue && !secret
            ? {
                issue,
                action: issuePath(url, issue),
                branch: branch
                  ? ((await branchChoices(ctx, url, req, _)).find((choice) => choice.value === branch)
                      ?.label ?? branch)
                  : null,
                employees:
                  issue === 'kiosk'
                    ? []
                    : ((await ctx.call(OPTIONS, {}, url, req)) as AnyRow[]).map((employee) => ({
                        value: String(employee.id),
                        label: `${String(employee.code)} · ${String(employee.name)}`,
                      })),
                // Every opened form is one request: sending it twice issues one secret.
                values:
                  issue === 'pin' ? values : { ...values, requestKey: values.requestKey || randomUUID() },
                errors: resultErrors(result, _, 'attendance_backend.result.failed'),
              }
            : null,
      }),
    })
  }

export const credentialRoutes: Record<string, RouteEntry> = { [CREDENTIALS_PATH]: credentialsRoute }
