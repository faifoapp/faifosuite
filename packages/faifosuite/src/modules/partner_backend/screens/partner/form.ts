// The partner forms: one schema each for the profile, the company's terms and an address.
//
// The page's commands declare the first two (page.tsx) and the address form runs the third in a
// KetJS form session, so a blank name, a malformed email or a limit that is not an amount is refused
// on its field before anything is sent. `partner.savePartner`, `partner.saveTerms` and
// `partner.saveAddress` check their own rules again, because a request need not come from here.
//
// A schema judges the command's whole input and drops a key it does not list, so each lists every key.

import { defineFormContract, defineFormSchema } from '@faifoapp/ketjs-view'
import { PARTNER_KINDS } from '../../paths.ts'

const optionalText = (maxLength: number) =>
  ({ type: 'text', nullable: true, empty: 'null', trim: true, maxLength }) as const

export type PartnerFormValues = {
  id: string
  kind: string
  name: string
  parentId: string | null
  vat: string | null
  ref: string | null
  email: string | null
  phone: string | null
  lang: string | null
}

export const partnerForm = defineFormSchema<PartnerFormValues>({
  fields: {
    id: { type: 'text', required: true },
    kind: { type: 'text', required: true, oneOf: PARTNER_KINDS },
    name: { type: 'text', required: true, trim: true, maxLength: 200 },
    parentId: { type: 'text', nullable: true, empty: 'null' },
    vat: optionalText(64),
    ref: optionalText(64),
    email: { ...optionalText(200), pattern: /^[^\s@]+@[^\s@]+$/ },
    phone: optionalText(64),
    lang: optionalText(16),
  },
})

export type TermsFormValues = {
  id: string
  partnerId: string
  creditLimit: string | null
  note: string | null
}

export const termsForm = defineFormSchema<TermsFormValues>({
  fields: {
    id: { type: 'text', required: true },
    partnerId: { type: 'text', required: true },
    // An amount in digits with an optional fraction, as the domain reads it.
    creditLimit: { ...optionalText(32), pattern: /^\d+(\.\d+)?$/ },
    note: optionalText(2000),
  },
})

export const ADDRESS_USES = ['contact', 'invoice', 'delivery', 'other'] as const

export type AddressFormValues = {
  use: string
  street1: string
  street2: string | null
  locality: string | null
  postalCode: string | null
  countryId: string
  provinceId: string
  divisionId: string
  isDefault: boolean
}

export const addressForm = defineFormContract<AddressFormValues>(
  'partner.address',
  defineFormSchema<AddressFormValues>({
    fields: {
      use: { type: 'text', required: true, oneOf: ADDRESS_USES },
      street1: { type: 'text', required: true, trim: true, maxLength: 200 },
      street2: optionalText(200),
      locality: optionalText(200),
      postalCode: optionalText(32),
      countryId: { type: 'text', required: true },
      // Only narrows the divisions to choose from; the address keeps the division.
      provinceId: { type: 'text', required: true },
      divisionId: { type: 'text', required: true },
      isDefault: { type: 'bool' },
    },
  }),
)
