import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext, SessionContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import type { Req } from '../../../backend/screen.ts'
import { crossSite } from '../../request.ts'
import type { UserRow } from '../types.ts'
import { PROFILE_PASSWORD_PATH, PROFILE_PATH, PROFILE_TIMEZONE_PATH, profileResultHref } from './paths.ts'
import { passwordErrors, readProfile } from './read.ts'
import { profilePageView } from './shell.tsx'
import { inScope } from '../../../../ui/scope.ts'

const unauthorized = (ctx: ServeContext, url: URL, req: Req) =>
  text(ctx.translate(ctx.localeOf(url, req))('user_backend.error.unauthorized'), { status: 401 })

/** The page of the person the request runs as, with the password refusal it answers, if any. */
const profilePage = async (ctx: ServeContext, url: URL, req: Req, userId: string, refusal?: unknown) => {
  const row = (await ctx.callUnchecked('user.getUser', { id: userId }, url, req)) as UserRow | null
  if (!row) return unauthorized(ctx, url, req)
  return adminClientPage(ctx, url, req, {
    title: 'user_backend.profile.title',
    active: PROFILE_PATH,
    view: profilePageView,
    words: ['user_backend.'],
    prepare: (_) => readProfile(ctx, url, req, _, row, refusal ? passwordErrors(_, refusal) : null),
  })
}

const profile =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    // The identity the request runs as: a cookie session or a gateway-asserted one. Reading the
    // cookie alone answered 401 to a tenant administrator who signed in through the gateway.
    const record = await ctx.requestIdentityOf(url, req)
    return record ? profilePage(ctx, url, req, record.userId) : unauthorized(ctx, url, req)
  }

const changePassword =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    const sessions = await ctx.sessionsOf(url, req)
    const record = await sessions?.of(req)
    if (!sessions || !record) return unauthorized(ctx, url, req)
    const form = await readForm(req)
    if (form.action && form.action !== 'change') return text('invalid action', { status: 400 })
    const result = (await ctx.call(
      'user.setPassword',
      {
        id: record.userId,
        currentPassword: form.currentPassword ?? '',
        newPassword: form.newPassword ?? '',
      },
      url,
      req,
    )) as { ok?: boolean; securityVersion?: number }
    if (!result.ok) return profilePage(ctx, url, req, record.userId, result)
    await sessions.endUserExcept(record.userId, record.id)
    const context: SessionContext = {
      companies: record.companies,
      company: record.company,
      branches: record.branches,
      branch: record.branch,
      securityVersion: Number(result.securityVersion ?? record.securityVersion),
    }
    if (!(await sessions.update(record, context))) return seeOther('/login')
    return seeOther(profileResultHref(url, 'password'))
  }

const changeTimezone =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    if (!(await ctx.requestIdentityOf(url, req))) return unauthorized(ctx, url, req)
    const form = await readForm(req)
    if (form.action && form.action !== 'save') return text('invalid action', { status: 400 })
    const result = (await ctx.callUnchecked(
      'user.setTimezone',
      { timezone: form.timezone ?? '' },
      url,
      req,
    )) as { ok?: boolean }
    return seeOther(
      result.ok ? profileResultHref(url, 'timezone') : inScope(url, `${PROFILE_PATH}?invalid=timezone`),
    )
  }

export const profileRoutes: Record<string, RouteEntry> = {
  [PROFILE_PATH]: profile,
  [PROFILE_PASSWORD_PATH]: changePassword,
  [PROFILE_TIMEZONE_PATH]: changeTimezone,
}
