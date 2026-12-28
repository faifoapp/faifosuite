export const FOLIOS_PATH = '/admin/hospitality/folios'

export const folioPath = (id: string) => `${FOLIOS_PATH}/${encodeURIComponent(id)}`

/** Where the open page reads the folio again. */
export const folioContextPath = (id: string) => `${folioPath(id)}/workspace-context`
