/** Classify the numeric Vietnamese formats used by partner and invoice forms. */
export const vietnameseTaxCodeKind = (value: unknown): 'enterprise' | 'personal' | null => {
  if (typeof value !== 'string') return null
  const code = value.trim()
  if (/^\d{10}(?:-?\d{3})?$/u.test(code)) return 'enterprise'
  if (/^\d{12}$/u.test(code)) return 'personal'
  return null
}

export const partnerTaxCodeNeedsCountry = (code: string): boolean =>
  Boolean(code) && vietnameseTaxCodeKind(code) === null && !/\p{L}/u.test(code)

const CHECK_WEIGHTS = [31, 29, 23, 19, 17, 13, 7, 5, 3]

/** This check is advisory. A branch uses the same check digit as its parent. */
export const partnerTaxCodeChecksumMismatch = (value: string): boolean => {
  if (vietnameseTaxCodeKind(value) !== 'enterprise') return false
  const code = value.trim()
  const sum = CHECK_WEIGHTS.reduce((total, weight, index) => total + weight * Number(code[index]), 0)
  return Number(code[9]) !== 10 - (sum % 11)
}
