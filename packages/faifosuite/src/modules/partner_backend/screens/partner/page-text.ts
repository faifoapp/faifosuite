import type { RecordContext } from '../../../../ui/client/record-runtime.tsx'
import type { PartnerPageData } from './types.ts'

export type PartnerContext = RecordContext<PartnerPageData>

/** The form the header's Save submits. */
/**
 * The control that holds one field of the profile. The page runtime keeps drafts by control name over
 * the whole page, rail included, and a conversation's own form also has a `name`: without the prefix
 * the partner's name would be taken for that empty field.
 */
export const partnerControl = (field: string): string => `partner_${field}`

export const PARTNER_FORM_ID = 'partner-identity-form'

export const partnerText = (c: PartnerContext, key: string): string => c.t(`partner_backend.${key}`)

export const pageLang = (): 'vi' | 'en' =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi'
