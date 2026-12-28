import type { CustomFilterField } from 'faifo-design'

/**
 * The language a rule on this field is worded in, for a number the reader types: "28.600,5" in Vietnamese.
 * The rule itself, in links and saved searches, stays the plain decimal `28600.5`.
 */
export const ruleNumberLocale = (
  field: Pick<CustomFilterField, 'type' | 'choices'> | undefined,
  locale: string | undefined,
): { numberLocale?: string } =>
  field?.type === 'number' && !field.choices?.length && locale ? { numberLocale: locale } : {}
