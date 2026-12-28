export const ADDRESSES_PATH = '/admin/addresses'
export const countryPath = (countryCode: string): string =>
  `${ADDRESSES_PATH}/${encodeURIComponent(countryCode)}`
