// The signed-in shopper's address book on the Channel API.
//
// Whose book it is comes from the session alone: no route takes a partner, and an
// address of someone else answers 404 like one that does not exist. A path serves one
// operation, so choosing a default and removing have paths of their own.

import type { ServeContext } from '@faifoapp/ketjs'
import { channelCommandId, defineChannelRoute, routesOf } from '../channel_api/core.ts'
import { domainFailure, idempotencyRequired } from './channel-routes.ts'

const envelope = { type: 'object', properties: { data: {}, error: {}, meta: { type: 'object' } } }
const optional = (maxLength: number) => ({ type: ['string', 'null'], maxLength })
const fields = {
  fullName: { type: 'string', maxLength: 200 },
  phone: { type: 'string', maxLength: 50 },
  address: { type: 'string', maxLength: 500 },
  wardId: { type: ['string', 'null'] },
  district: optional(200),
  city: optional(200),
  isDefault: { type: 'boolean' },
}
const params = { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }
const base = { profile: 'customer', auth: 'customer' } as const
const write = { key: 'website_retail.addresses', action: 'write' }
const rateLimit = { action: 'retail.address.write', limit: 120, windowMs: 60 * 60_000 }

type Result = { ok?: boolean; address?: unknown; items?: unknown }
type Args = Parameters<ServeContext['callUnchecked']>

const run = async (ctx: ServeContext, fn: string, input: Args[1], url: Args[2], req: Args[3]) => {
  const result = (await ctx.callUnchecked(`website_retail.${fn}`, input, url, req)) as Result
  return result.ok
    ? { data: result.address ?? { removed: true } }
    : domainFailure(ctx, url!, req as never, result)
}

export const addressRoutes = routesOf(
  defineChannelRoute({
    ...base,
    method: 'GET',
    path: 'retail/addresses',
    operationId: 'customer.retail.addresses.list',
    summary: 'The shopper’s saved delivery addresses, the default one first.',
    capability: { key: 'website_retail.addresses', action: 'read' },
    responses: { '200': envelope },
    handler: async (ctx, url, req, _params, request) => {
      const { partnerId } = request.identity!.account
      const result = (await ctx.callUnchecked(
        'website_retail.listChannelAddresses',
        { partnerId },
        url,
        req,
      )) as Result
      return { data: result.items }
    },
  }),
  defineChannelRoute({
    ...base,
    method: 'POST',
    path: 'retail/addresses/create',
    operationId: 'customer.retail.addresses.create',
    summary:
      'Save a delivery address. `wardId` comes from the ward lookup and sets the province; without it, `district` and `city` are kept as typed.',
    capability: write,
    request: {
      body: {
        type: 'object',
        additionalProperties: false,
        properties: fields,
        required: ['fullName', 'phone', 'address'],
      },
    },
    responses: { '201': envelope },
    idempotent: true,
    rateLimit,
    handler: async (ctx, url, req, _params, request) => {
      const key = String(req.headers['idempotency-key'] ?? '').trim()
      if (!key) return idempotencyRequired(ctx, url, req)
      const identity = request.identity!
      const result = (await ctx.callUnchecked(
        'website_retail.createChannelAddress',
        {
          ...request.body,
          id: channelCommandId('address', identity, key),
          partnerId: identity.account.partnerId,
        },
        url,
        req,
        {
          idempotencyKey: key,
          idempotencyNamespace: `customer:${identity.realmId}:${identity.accountId}:retail-address`,
        },
      )) as Result
      return result.ok ? { status: 201, data: result.address } : domainFailure(ctx, url, req, result)
    },
  }),
  defineChannelRoute({
    ...base,
    method: 'PATCH',
    path: 'retail/addresses/{id}',
    operationId: 'customer.retail.addresses.update',
    summary:
      'Change a saved address. Fields left out stay as they are. An address with a ward keeps it until `wardId` is sent; a `city` in another province then answers `wardRequired`.',
    capability: write,
    request: { params, body: { type: 'object', additionalProperties: false, properties: fields } },
    responses: { '200': envelope },
    rateLimit,
    handler: (ctx, url, req, { id }, request) =>
      run(
        ctx,
        'updateChannelAddress',
        { id, partnerId: request.identity!.account.partnerId, patch: request.body },
        url,
        req,
      ),
  }),
  defineChannelRoute({
    ...base,
    method: 'POST',
    path: 'retail/addresses/{id}/default',
    operationId: 'customer.retail.addresses.default',
    summary: 'Make a saved address the default one.',
    capability: write,
    request: { params },
    responses: { '200': envelope },
    rateLimit,
    handler: (ctx, url, req, { id }, request) =>
      run(ctx, 'chooseChannelAddress', { id, partnerId: request.identity!.account.partnerId }, url, req),
  }),
  defineChannelRoute({
    ...base,
    method: 'POST',
    path: 'retail/addresses/{id}/remove',
    operationId: 'customer.retail.addresses.remove',
    summary: 'Take an address out of the book. Orders already placed keep their delivery address.',
    capability: write,
    request: { params },
    responses: { '200': envelope },
    rateLimit,
    handler: (ctx, url, req, { id }, request) =>
      run(ctx, 'removeChannelAddress', { id, partnerId: request.identity!.account.partnerId }, url, req),
  }),
)
