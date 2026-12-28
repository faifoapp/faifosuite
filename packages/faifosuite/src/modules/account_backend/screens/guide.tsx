import { markupOf } from '../../../ui/markup-data.ts'
import { HELP } from '../../product_backend/screens/help-words.ts'
import type { GuideData } from './guide-data.ts'
import { accountingScreenHelp } from './help.tsx'
import { VendorBillHelp } from './vendor-bill-help.tsx'

/** The accounting guide of an address, with the vendor bills guide beside it where one is read. */
export const screenGuide = (url: URL, locale: string, vendorBill = false): GuideData | null => {
  const lang = locale === 'en' ? 'en' : 'vi'
  const accounting = markupOf(accountingScreenHelp(url, locale))
  const own = vendorBill ? markupOf(<VendorBillHelp lang={lang} />) : undefined
  if (accounting === undefined && own === undefined) return null
  return {
    markup: `${accounting ?? ''}${own ?? ''}`,
    ...(vendorBill ? { label: HELP[lang].trigger } : {}),
  }
}
