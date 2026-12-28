type LegalAddress = { id?: unknown; use?: unknown; countryCode?: unknown }
type AddressDefault = { use?: unknown; addressId?: unknown }

export const legalAddressCountry = (
  addresses: readonly LegalAddress[],
  defaults: readonly AddressDefault[],
): string | null => {
  const addressFor = (use: string) => {
    const preferred = defaults.find((row) => row.use === use)
    const selected = preferred && addresses.find((row) => row.use === use && row.id === preferred.addressId)
    return selected ?? addresses.find((row) => row.use === use)
  }
  const legal = addressFor('invoice') ?? addressFor('contact')
  return (
    String(legal?.countryCode ?? '')
      .trim()
      .toUpperCase() || null
  )
}
