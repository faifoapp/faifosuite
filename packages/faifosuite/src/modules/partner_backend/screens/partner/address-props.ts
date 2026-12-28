// What the `partner_backend:address.form` joint needs for each address of a partner and for a new
// one: the countries, the divisions around the address and the form's words.

import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { inScope } from '../../../../ui/scope.ts'
import { addressPath } from '../../paths.ts'
import { ADDRESS_USES } from './form.ts'
import type { AddressFormProps, AddressRow, Division } from './types.ts'

type Req = Parameters<Route>[1]

// Country codes the address domain accepts are ISO 3166-1 alpha-2. Seeded records may bypass its
// catalog check, and a synthetic id must not reach every form as a choice.
const countryCodeOf = (value: unknown) =>
  String(value ?? '')
    .trim()
    .toUpperCase()

const countryChoices = async (ctx: ServeContext, url: URL, req: Req, _: Translator) => {
  // The country lists belong to the address module; without them the form still offers VN.
  const [installed, available] = await Promise.all([
    optionalRead<AnyRow[]>(ctx, 'address.listCountries', {}, url, req, []),
    optionalRead<AnyRow[]>(ctx, 'address.availableCatalogs', {}, url, req, []),
  ])
  const codes = new Set([
    ...[
      ...installed.map((row) => countryCodeOf(row.code)),
      ...available.map((row) => countryCodeOf(row.countryCode)),
    ].filter((code) => /^[A-Z]{2}$/.test(code)),
    'VN',
  ])
  return [...codes].sort().map((value) => {
    const row = installed.find((entry) => countryCodeOf(entry.code) === value)
    return {
      value,
      label: String(
        row?.localName || row?.name || (value === 'VN' ? _('partner_backend.address.country.VN') : value),
      ),
    }
  })
}

const labelsOf = (_: Translator): Record<string, string> => ({
  use: _('partner_backend.address.use'),
  street: _('partner_backend.address.street'),
  street2: _('partner_backend.address.street2'),
  locality: _('partner_backend.address.locality'),
  localityHint: _('partner_backend.address.localityHint'),
  postalCode: _('partner_backend.address.zip'),
  country: _('partner_backend.address.country'),
  province: _('partner_backend.address.province'),
  division: _('partner_backend.address.division'),
  chooseProvince: _('partner_backend.address.chooseProvince'),
  chooseDivision: _('partner_backend.address.chooseDivision'),
  loading: _('partner_backend.address.loading'),
  loadError: _('partner_backend.address.loadError'),
  catalogMissing: _('partner_backend.address.catalogMissing'),
  default: _('partner_backend.address.default'),
  previewHint: _('partner_backend.address.previewHint'),
  retry: _('partner_backend.address.retry'),
  unknown: _('partner_backend.address.unknown'),
  unknownHint: _('partner_backend.address.unknownHint'),
  // The words of what the form's own schema refuses.
  ...Object.fromEntries(
    ['required', 'type', 'oneOf', 'maxLength'].map((code) => [
      `validation.${code}`,
      _(`backend.validation.${code}`, code === 'maxLength' ? { max: 200 } : {}),
    ]),
  ),
})

/** The form's props by address id; the empty id is a new address. */
export const addressFormProps = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  partnerId: string,
  addresses: readonly AddressRow[],
): Promise<Record<string, AddressFormProps>> => {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const countries = await countryChoices(ctx, url, req, _)
  const held = new Map<string, Promise<Division[]>>()
  const divisions = (countryCode: string, parentId: string | null): Promise<Division[]> => {
    const key = `${countryCode}:${parentId ?? ''}`
    const reading =
      held.get(key) ??
      optionalRead<AnyRow[]>(
        ctx,
        'address.listDivisionChildren',
        { countryCode, parentId, limit: 1000 },
        url,
        req,
        [],
      ).then((rows) => rows.map((row) => ({ id: String(row.id), officialName: String(row.officialName) })))
    held.set(key, reading)
    return reading
  }
  const shared = {
    lang: ctx.localeOf(url, req).startsWith('en') ? ('en' as const) : ('vi' as const),
    countries,
    uses: ADDRESS_USES.map((value) => ({ value, label: _(`partner.use.${value}`) })),
    labels: labelsOf(_),
    defaultCountry: 'VN',
  }
  const formFor = async (address: Partial<AddressRow>): Promise<AddressFormProps> => {
    const countryCode = String(address.countryCode || 'VN')
    const path = address.divisionId
      ? await optionalRead<AnyRow[]>(
          ctx,
          'address.resolveDivisionPath',
          { id: address.divisionId },
          url,
          req,
          [],
        )
      : []
    const province = path.find((entry) => Number(entry.level) === 1)
    const provinceId = province?.id ? String(province.id) : null
    return {
      ...shared,
      action: inScope(url, addressPath(partnerId, address.id)),
      address,
      provinces: await divisions(countryCode, null),
      provinceId,
      divisions: provinceId ? await divisions(countryCode, provinceId) : [],
      submitLabel: _(`partner_backend.action.${address.id ? 'saveAddress' : 'addAddress'}`),
    }
  }
  const entries = await Promise.all([
    ...addresses.map(async (address) => [address.id, await formFor(address)] as const),
    formFor({ use: 'contact', countryCode: 'VN', isDefault: false }).then((form) => ['', form] as const),
  ])
  return Object.fromEntries(entries)
}
