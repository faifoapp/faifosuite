export const PROVIDERS_PATH = '/admin/oauth/providers'
export const PROVIDERS_READ_PATH = '/admin/oauth/providers/read'
export const PROVIDER_KIND = 'oauth.provider'
export const PROVIDERS_MARKER = 'oauth-providers'
export const providerPath = (id: string): string => `${PROVIDERS_PATH}/${id}`
export const providerContextPath = (id: string): string => `${PROVIDERS_PATH}/${id}/context`
/** Where a provider sends the person back after signing in; the domain accepts only this path. */
export const callbackUri = (origin: string, code: string): string =>
  `${origin}/auth/oauth/${encodeURIComponent(code)}/callback`
