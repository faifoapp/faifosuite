export const IDENTITIES_PATH = '/admin/oauth/identities'
export const IDENTITIES_READ_PATH = '/admin/oauth/identities/read'
export const IDENTITY_KIND = 'oauth.identity'
export const IDENTITIES_MARKER = 'oauth-identities'
/** What the address narrows the list to: one provider's links, or one person's. */
export const IDENTITIES_PIN = ['provider', 'user']
export const identityContextPath = (id: string): string => `${IDENTITIES_PATH}/${id}/context`
