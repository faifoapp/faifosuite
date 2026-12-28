// The addresses, functions and choices of the partner screens, in one place.

export const LIST_PATH = '/admin/partner/partners'
/** One page of the list; the browser posts the list's address to it. */
export const READ_PATH = `${LIST_PATH}/read`
export const BULK_PATH = `${LIST_PATH}/bulk`
/** A partner's own page, `new` when creating. */
export const partnerPath = (id: string) => `${LIST_PATH}/${encodeURIComponent(id)}`
/** The page's one read: the record or the defaults, and what is placed on it. */
export const partnerContextPath = (id: string) => `${partnerPath(id)}/context`
export const PARTNER_ROUTE = `${LIST_PATH}/{id}`
export const CONTEXT_ROUTE = `${PARTNER_ROUTE}/context`
/** Where the address form posts: without an id it adds an address. */
export const addressPath = (partnerId: string, addressId?: string) =>
  `${partnerPath(partnerId)}/addresses${addressId ? `/${encodeURIComponent(addressId)}` : ''}`

export const LIST_FN = 'partner.listPartners'
export const COUNT_FN = 'partner.countPartners'
export const GET_FN = 'partner.getPartner'
export const SAVE_FN = 'partner.savePartner'
export const GRANT_FN = 'partner.grantRole'
export const REVOKE_FN = 'partner.revokeRole'
export const ARCHIVE_FN = 'partner.archivePartner'
export const BULK_FN = 'partner.archivePartners'
export const ADDRESS_FN = 'partner.saveAddress'
export const TERMS_GET_FN = 'partner.getTerms'
export const TERMS_SAVE_FN = 'partner.saveTerms'

/** The record kind the runtime and `faifo:records-changed` name a partner by. */
export const PARTNER_KIND = 'partner.partner'
export const PARTNER_PAGE_ISLAND = 'partner.partner-page'

export const PARTNER_ROLES = ['customer', 'supplier', 'employee'] as const
export const PARTNER_KINDS = ['company', 'person'] as const
/** What the list can be grouped by. */
export const PARTNER_GROUPS = ['kind', 'state'] as const
export const PARTNER_SORTS = ['name', 'kind', 'email', 'phone', 'ref'] as const
export const SORT_PARAMS = ['sort', 'dir'] as const

/** Set on the document once the browser can open these pages in place. */
export const READY_ATTRIBUTE = 'data-partner-client-pages-ready'
/** The message prefixes the partner pages read besides the shell's own. */
export const PARTNER_WORDS = ['partner_backend.', 'partner.'] as const
