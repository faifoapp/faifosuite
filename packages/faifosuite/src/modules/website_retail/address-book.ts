// A signed-in shopper's own delivery addresses.
//
// An entry is one of the partner's delivery addresses, so an address staff typed or an
// import brought over is in the book without a second copy. What a storefront adds to it,
// the recipient, the shopper's choice of default and "take this out of my book", is kept
// in `SavedAddress`.
//
// Checkout writes one delivery address per order as that order's record. Those rows are
// not the shopper's saved addresses, so the book leaves them out.
//
// The default here is not `partner.AddressDefault`: Delivery reads that one to find where
// a web order goes, and a shopper choosing another default must not redirect an order that
// is already waiting to be shipped.

import { asc, defineFn, eq, from } from '@faifoapp/ketjs'
import type { Ctx, FnSpec, Row } from '@faifoapp/ketjs'
import { fold, WARD_COUNTRY, wardEffects, wardOf, wardView } from './wards.ts'

const MAX_ADDRESSES = 50
const PHONE = /^[+()\d\s.-]{6,50}$/u

type Issue = { field: string; code: string; messageKey: string }
const problem = (field: string, code: string): Issue => ({
  field,
  code,
  messageKey: `website_retail.error.${code}`,
})
const failure = (...errors: Issue[]) => ({ ok: false as const, errors })
const text = (value: unknown): string | null => String(value ?? '').trim() || null

/** The address a web order was sent to, recorded by checkout under the order's own id. */
export const orderAddressId = (orderId: string): string => `${orderId}-delivery`
const ORDER_ADDRESS = /^channel_[0-9a-f]{32}-delivery$/

type Entry = { address: Row; saved: Row | null }

/** The partner's book, oldest id first; every read and write below goes through it. */
const bookOf = async (ctx: Ctx, partnerId: unknown): Promise<Entry[]> => {
  const Address = ctx.table('partner.Address')
  const Saved = ctx.table('website_retail.SavedAddress')
  const rows = await ctx.db.all(
    from(Address)
      .where(eq(Address.partnerId, partnerId), eq(Address.use, 'delivery'))
      .orderBy(asc(Address.id)),
  )
  const saved = new Map(
    (await ctx.db.all(from(Saved).where(eq(Saved.partnerId, partnerId)))).map((row) => [String(row.id), row]),
  )
  return rows
    .filter((row) => !ORDER_ADDRESS.test(String(row.id)))
    .map((address) => ({ address, saved: saved.get(String(address.id)) ?? null }))
    .filter((entry) => entry.saved?.removed !== true)
}

/**
 * The address chosen last; until the shopper chooses, the partner's own default when it is
 * in the book, else the first. A time instead of a flag means two choices made at once
 * still leave exactly one default.
 */
const defaultOf = async (ctx: Ctx, partnerId: unknown, book: Entry[]): Promise<string | null> => {
  const time = (entry: Entry) => new Date(entry.saved!.defaultAt as string).getTime()
  const chosen = book
    .filter((entry) => entry.saved?.defaultAt != null)
    .reduce<Entry | null>((last, entry) => (last && time(last) >= time(entry) ? last : entry), null)
  if (chosen) return String(chosen.address.id)
  const held = (await ctx.db.select('partner.AddressDefault', { partnerId, use: 'delivery' }))[0]
  const entry = book.find((candidate) => candidate.address.id === held?.addressId) ?? book[0]
  return entry ? String(entry.address.id) : null
}

const viewsOf = async (ctx: Ctx, partnerId: unknown) => {
  const book = await bookOf(ctx, partnerId)
  if (!book.length) return []
  const partner = (await ctx.db.select('partner.Partner', { id: partnerId }))[0]
  const chosen = await defaultOf(ctx, partnerId, book)
  const views = []
  for (const { address, saved } of book) {
    const ward = address.divisionId ? await wardOf(ctx, address.divisionId) : null
    views.push({
      id: String(address.id),
      fullName: saved?.fullName ?? partner?.name ?? null,
      phone: saved?.phone ?? partner?.phone ?? null,
      address: [address.street1, address.street2].filter(Boolean).join(', '),
      ward: ward ? wardView(ward) : null,
      district: address.divisionText ?? null,
      city: ward?.provinceName ?? address.locality ?? null,
      isDefault: String(address.id) === chosen,
    })
  }
  return views.sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
}

const viewOf = async (ctx: Ctx, partnerId: unknown, id: unknown) =>
  (await viewsOf(ctx, partnerId)).find((view) => view.id === id) ?? null

type Place = Pick<Row, 'countryId' | 'divisionId' | 'divisionText' | 'locality'>

/** A ward names its province, so it replaces whatever district and city were typed. */
const placeOf = async (ctx: Ctx, args: Row): Promise<Place | null> => {
  if (!args.wardId)
    return {
      countryId: null,
      divisionId: null,
      divisionText: text(args.district),
      locality: text(args.city),
    }
  const ward = await wardOf(ctx, args.wardId)
  return ward ? { countryId: WARD_COUNTRY, divisionId: ward.id, divisionText: null, locality: null } : null
}

/** "TP. Hồ Chí Minh" and "Thành phố Hồ Chí Minh" are one province. */
const provinceKey = (value: unknown): string => fold(value).replace(/^(tinh|thanh pho|tp)\s+/u, '')

/**
 * Where an edited address is now; no fields when it has not moved, null when the ward sent is
 * unknown. An address with a ward keeps it until `wardId` itself is sent, because a page that
 * only knows names sends district and city back with every edit. Another province can not go
 * with that ward, and keeping quiet would ship to the old place, so that asks for the ward.
 */
const movedPlace = async (
  ctx: Ctx,
  address: Row,
  patch: Row,
): Promise<Partial<Place> | 'wardRequired' | null> => {
  if ('wardId' in patch) {
    if (patch.wardId) return placeOf(ctx, patch)
  } else {
    if (!('district' in patch || 'city' in patch)) return {}
    const ward = address.divisionId ? await wardOf(ctx, address.divisionId) : null
    if (ward) {
      const city = provinceKey(patch.city)
      return city && city !== provinceKey(ward.provinceName) ? 'wardRequired' : {}
    }
  }
  return placeOf(ctx, {
    district: 'district' in patch ? patch.district : address.divisionText,
    city: 'city' in patch ? patch.city : address.locality,
  })
}

const recipientIssues = (args: Row): Issue[] => {
  const issues: Issue[] = []
  const fullName = text(args.fullName)
  if (!fullName) issues.push(problem('fullName', 'recipientRequired'))
  else if (fullName.length > 200) issues.push(problem('fullName', 'invalidName'))
  const phone = text(args.phone)
  if (!phone) issues.push(problem('phone', 'phoneRequired'))
  else if (!PHONE.test(phone)) issues.push(problem('phone', 'invalidPhone'))
  const address = text(args.address)
  if (!address) issues.push(problem('address', 'addressRequired'))
  else if (address.length > 500) issues.push(problem('address', 'addressTooLong'))
  return issues
}

const save = async (ctx: Ctx, entry: Entry | null, row: Row) => {
  if (entry?.saved) await ctx.db.update('website_retail.SavedAddress', { id: row.id }, row)
  else
    await ctx.db.insert('website_retail.SavedAddress', {
      fullName: null,
      phone: null,
      defaultAt: null,
      removed: false,
      ...row,
    })
}

const READS = [
  'read:partner.Partner',
  'read:partner.Address',
  'read:partner.AddressDefault',
  'read:website_retail.SavedAddress',
  ...wardEffects,
]
const WRITES = ['write:partner.Address', 'write:website_retail.SavedAddress']
const channel = { exposure: 'internal', anonymous: true } as const
const output = { ok: 'bool', address: 'json?', errors: 'json?' }

export const addressBookFunctions: Record<string, FnSpec> = {
  listChannelAddresses: defineFn({
    ...channel,
    input: { partnerId: 'id' },
    output: { ok: 'bool', items: 'json' },
    effects: READS,
    handler: async (ctx: Ctx, args) => ({ ok: true, items: await viewsOf(ctx, args.partnerId) }),
  }),

  createChannelAddress: defineFn({
    ...channel,
    input: {
      id: 'id',
      partnerId: 'id',
      fullName: 'text?',
      phone: 'text?',
      address: 'text?',
      wardId: 'id?',
      district: 'text?',
      city: 'text?',
      isDefault: 'bool?',
    },
    output,
    effects: [...READS, ...WRITES],
    idempotent: true,
    handler: async (ctx: Ctx, args) => {
      const issues = recipientIssues(args)
      const place = await placeOf(ctx, args)
      if (!place) issues.push(problem('wardId', 'wardUnavailable'))
      if (issues.length || !place) return failure(...issues)
      return ctx.tx(async (tx) => {
        if ((await bookOf(tx, args.partnerId)).length >= MAX_ADDRESSES)
          return failure(problem('id', 'addressBookFull'))
        await tx.db.insert('partner.Address', {
          id: args.id,
          partnerId: args.partnerId,
          use: 'delivery',
          street1: text(args.address),
          street2: null,
          postalCode: null,
          countryCode: WARD_COUNTRY,
          ...place,
        })
        await save(tx, null, {
          id: args.id,
          partnerId: args.partnerId,
          fullName: text(args.fullName),
          phone: text(args.phone),
          defaultAt: args.isDefault === true ? new Date().toISOString() : null,
        })
        return { ok: true, address: await viewOf(tx, args.partnerId, args.id) }
      })
    },
  }),

  /** Only what is sent changes; `patch` carries the fields of the request as they came. */
  updateChannelAddress: defineFn({
    ...channel,
    input: { id: 'id', partnerId: 'id', patch: 'json' },
    output,
    effects: [...READS, ...WRITES],
    handler: async (ctx: Ctx, args) =>
      ctx.tx(async (tx) => {
        const entry = (await bookOf(tx, args.partnerId)).find(({ address }) => address.id === args.id)
        if (!entry) return failure(problem('id', 'addressNotFound'))
        const patch = args.patch as Row
        // A name or phone the customer record still lacks is not this edit's to ask for.
        const issues = recipientIssues(patch).filter(({ field }) => field in patch)
        const place = await movedPlace(tx, entry.address, patch)
        if (!place) issues.push(problem('wardId', 'wardUnavailable'))
        if (place === 'wardRequired') issues.push(problem('wardId', place))
        if (issues.length || !place || place === 'wardRequired') return failure(...issues)
        await tx.db.update(
          'partner.Address',
          { id: args.id },
          {
            // Both street lines were shown as one, so an edited line replaces both.
            ...('address' in patch ? { street1: text(patch.address), street2: null } : {}),
            ...place,
          },
        )
        await save(tx, entry, {
          id: args.id,
          partnerId: args.partnerId,
          ...('fullName' in patch ? { fullName: text(patch.fullName) } : {}),
          ...('phone' in patch ? { phone: text(patch.phone) } : {}),
          ...(patch.isDefault === true ? { defaultAt: new Date().toISOString() } : {}),
        })
        return { ok: true, address: await viewOf(tx, args.partnerId, args.id) }
      }),
  }),

  chooseChannelAddress: defineFn({
    ...channel,
    input: { id: 'id', partnerId: 'id' },
    output,
    effects: [...READS, 'write:website_retail.SavedAddress'],
    handler: async (ctx: Ctx, args) =>
      ctx.tx(async (tx) => {
        const entry = (await bookOf(tx, args.partnerId)).find(({ address }) => address.id === args.id)
        if (!entry) return failure(problem('id', 'addressNotFound'))
        await save(tx, entry, {
          id: args.id,
          partnerId: args.partnerId,
          defaultAt: new Date().toISOString(),
        })
        return { ok: true, address: await viewOf(tx, args.partnerId, args.id) }
      }),
  }),

  /** Takes the address out of the book. Orders and shipments may point at the row, so it stays. */
  removeChannelAddress: defineFn({
    ...channel,
    input: { id: 'id', partnerId: 'id' },
    output: { ok: 'bool', errors: 'json?' },
    effects: [
      'read:partner.Address',
      'read:website_retail.SavedAddress',
      'write:website_retail.SavedAddress',
    ],
    handler: async (ctx: Ctx, args) =>
      ctx.tx(async (tx) => {
        const entry = (await bookOf(tx, args.partnerId)).find(({ address }) => address.id === args.id)
        if (!entry) return failure(problem('id', 'addressNotFound'))
        await save(tx, entry, { id: args.id, partnerId: args.partnerId, defaultAt: null, removed: true })
        return { ok: true }
      }),
  }),
}
