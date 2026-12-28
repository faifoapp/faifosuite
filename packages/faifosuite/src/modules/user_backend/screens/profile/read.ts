import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { Req } from '../../../backend/screen.ts'
import type { ContextBranch, ContextCompany } from '../context.tsx'
import type { UserRow } from '../types.ts'
import { PROFILE_PASSWORD_PATH, PROFILE_TIMEZONE_PATH, profileResult } from './paths.ts'
import type { PasswordErrors, ProfilePageData, ProfileSession } from './types.ts'
import { inScope } from '../../../../ui/scope.ts'

const TIMEZONES = ['Asia/Ho_Chi_Minh', 'Asia/Singapore', 'Europe/London', 'America/New_York', 'UTC']

type Issue = { field?: string; code?: string }

/** The refusals of a password change, each beside the field it is about. */
export const passwordErrors = (_: Translator, result: unknown): PasswordErrors => {
  const errors: PasswordErrors = { form: [] }
  for (const { field, code } of (result as { errors?: Issue[] } | null)?.errors ?? []) {
    const message = _(code ?? 'user.error.required')
    if (field === 'currentPassword' || field === 'newPassword') errors[field] ??= message
    else errors.form.push(message)
  }
  if (!errors.currentPassword && !errors.newPassword && !errors.form.length)
    errors.form.push(_('user_backend.profile.failed'))
  return errors
}

const readSessions = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
  userId: string,
): Promise<{ rows: ProfileSession[]; signedIn: boolean }> => {
  const sessions = await ctx.sessionsOf(url, req)
  if (!sessions) return { rows: [], signedIn: false }
  const [current, held, places] = await Promise.all([
    sessions.of(req),
    sessions.store.listUser(userId),
    optionalRead<{ companies: ContextCompany[]; branches: ContextBranch[] }>(
      ctx,
      'user.contextOptions',
      { userId },
      url,
      req,
      { companies: [], branches: [] },
    ),
  ])
  const companies = new Map(places.companies.map((row) => [row.id, row.name]))
  const branches = new Map(
    places.branches.map((row) => [row.id, row.isRoot ? _('backend.context.rootBranch') : row.name]),
  )
  return {
    signedIn: Boolean(current),
    rows: held.map((row) => {
      const own = row.id === current?.id
      return {
        id: row.id,
        current: own,
        startedAt: row.createdAt,
        company: (row.company && companies.get(row.company)) || null,
        branch: (row.branch && branches.get(row.branch)) || null,
        revokeAction: own
          ? null
          : inScope(url, `/admin/users/${encodeURIComponent(userId)}/sessions/${encodeURIComponent(row.id)}`),
      }
    }),
  }
}

export const readProfile = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  _: Translator,
  row: UserRow,
  refused: PasswordErrors | null = null,
): Promise<ProfilePageData> => {
  const [{ rows, signedIn }, integration] = await Promise.all([
    readSessions(ctx, url, req, _, row.id),
    ctx.joint(url, req, 'user_backend:profile.external-identities', { userId: row.id }),
  ])
  const timezone = row.timezone ?? ''
  return {
    account: { name: row.name, login: row.login, email: row.email ?? null, accessKind: row.accessKind },
    timezone: {
      action: inScope(url, PROFILE_TIMEZONE_PATH),
      value: timezone,
      choices: !timezone || TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES],
      error: url.searchParams.get('invalid') === 'timezone' ? _('user.error.timezone') : null,
    },
    // Passwords are changed against a cookie session; a gateway identity's password belongs to the
    // sign-in provider, so the form is not offered there (its POST would only answer 401).
    password: signedIn ? { action: inScope(url, PROFILE_PASSWORD_PATH), errors: refused } : null,
    sessions: rows,
    integration: renderToString(html`${integration}`),
    result: profileResult(url.searchParams.get('result')),
  }
}
