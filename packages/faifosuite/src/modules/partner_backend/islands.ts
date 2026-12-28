import { defineIsland } from '@faifoapp/ketjs-view'
import { PARTNER_PAGE_ISLAND } from './paths.ts'
import { addressFormIsland } from './screens/partner/components/address-form.tsx'
import { partnerPageIsland } from './screens/partner/island.ts'
import type { AddressFormProps } from './screens/partner/types.ts'

export const islands = {
  [PARTNER_PAGE_ISLAND]: partnerPageIsland,
  'partner.address-form': defineIsland<AddressFormProps>()({
    props: {
      lang: 'text',
      action: 'text',
      address: 'json',
      countries: 'json',
      provinces: 'json',
      provinceId: 'id?',
      divisions: 'json',
      uses: 'json',
      labels: 'json',
      submitLabel: 'text',
      defaultCountry: 'text?',
    },
    client: 'partner-address-form.mjs',
    export: 'addressFormIsland',
    view: addressFormIsland,
  }),
}
