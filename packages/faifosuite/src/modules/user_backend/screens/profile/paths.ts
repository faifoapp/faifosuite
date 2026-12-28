import { inScope } from '../../../../ui/scope.ts'

export const PROFILE_PATH = '/admin/profile'
export const PROFILE_PASSWORD_PATH = '/admin/profile/password'
export const PROFILE_TIMEZONE_PATH = '/admin/profile/timezone'

/** What a saved form of this page changed; the page says it once after the redirect. */
export const PROFILE_RESULTS = ['timezone', 'password', 'session'] as const
export type ProfileResult = (typeof PROFILE_RESULTS)[number]

export const profileResult = (value: string | null): ProfileResult | null =>
  PROFILE_RESULTS.find((result) => result === value) ?? null

export const profileResultHref = (url: URL, result: ProfileResult): string =>
  inScope(url, `${PROFILE_PATH}?result=${result}`)
