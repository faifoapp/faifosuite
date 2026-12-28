import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { IncomingMessage } from 'node:http'
import { Socket } from 'node:net'
import { test } from 'node:test'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import {
  appCacheSession,
  bindAppCacheGatewaySession,
} from '../packages/faifosuite/src/modules/backend/cache-session.ts'

const url = new URL('https://commerce.example/admin/cache-session')
type Identity = NonNullable<Awaited<ReturnType<ServeContext['requestIdentityOf']>>>
const staff: Identity = {
  userId: 'operator',
  company: 'store',
  companies: ['store', 'outlet'],
  branch: 'central',
  securityVersion: 1,
  sessionId: 'cookie-session-1',
  origin: 'session',
}

const cookieExpiresAt = Date.now() + 60_000

const request = () => {
  const req = new IncomingMessage(new Socket())
  req.method = 'GET'
  return req
}

function data(result: Awaited<ReturnType<Route>>) {
  assert.equal(typeof result.body, 'string')
  return JSON.parse(result.body as string)
}

function route(identity: Identity | null, deploymentName = 'commerce', tenant = 'store') {
  const ctx = {
    deploymentName,
    tenantKeyOf: () => tenant,
    config: { secret: 'test-server-secret' },
    requestIdentityOf: async () => identity,
    sessionsOf: async () => ({
      store: { read: async () => ({ expiresAt: cookieExpiresAt }) },
    }),
  } as unknown as ServeContext
  return appCacheSession(ctx)
}

test('Commerce cache bootstrap is session-bound, returns scope, and forbids caching the response', async () => {
  const invoke = (identity: Identity, deployment?: string, tenant?: string) =>
    route(identity, deployment, tenant)(url, request(), {})
  const response = await invoke(staff)
  assert.equal(response.headers?.['cache-control'], 'no-store')
  const first = data(response)
  assert.equal(first.company, 'store')
  assert.equal(first.branch, 'central')
  assert.equal(first.expiresAt, cookieExpiresAt)
  assert.equal(first.renewable, true)
  assert.equal(Buffer.from(first.cacheKey, 'base64url').byteLength, 32)
  assert.notEqual(first.partition, first.cacheKey)
  assert.deepEqual(data(await invoke(staff)), first)

  const changedScope = data(await invoke({ ...staff, company: 'outlet', branch: null }))
  assert.equal(changedScope.partition, first.partition)
  assert.equal(changedScope.cacheKey, first.cacheKey)
  assert.equal(changedScope.company, 'outlet')
  assert.equal(changedScope.branch, null)

  // What opens the account's drafts stays the same after the next sign-in, and is nobody else's.
  assert.equal(first.account, 'operator')
  assert.equal(Buffer.from(first.draftKey, 'base64url').byteLength, 32)
  assert.equal(new Set([first.partition, first.cacheKey, first.draftSpace, first.draftKey]).size, 4)
  const again = data(await invoke({ ...staff, sessionId: 'cookie-session-2', securityVersion: 2 }))
  assert.deepEqual(
    [again.draftOwner, again.draftSpace, again.draftKey],
    [first.draftOwner, first.draftSpace, first.draftKey],
  )
  assert.match(first.draftOwner, /^[\w-]{43}$/u)
  for (const changed of [
    invoke({ ...staff, userId: 'manager' }),
    invoke(staff, 'commerce-fixture'),
    invoke(staff, 'commerce', 'second-tenant'),
  ]) {
    const result = data(await changed)
    assert.notEqual(result.draftOwner, first.draftOwner)
    assert.notEqual(result.draftSpace, first.draftSpace)
    assert.notEqual(result.draftKey, first.draftKey)
  }

  for (const changed of [
    invoke({ ...staff, sessionId: 'cookie-session-2' }),
    invoke({ ...staff, userId: 'manager' }),
    invoke({ ...staff, securityVersion: 2 }),
    invoke(staff, 'commerce-fixture'),
    invoke(staff, 'commerce', 'second-tenant'),
  ]) {
    const result = data(await changed)
    assert.notEqual(result.partition, first.partition)
    assert.notEqual(result.cacheKey, first.cacheKey)
  }
})

test('Commerce cache bootstrap declines an anonymous request or an unbound request identity', async () => {
  const web = { ...staff, origin: 'request' } as const
  assert.equal((await route(null)(url, request(), {})).status, 401)
  assert.equal(data(await route(web)(url, request(), {})), null)
  const req = request()
  const expiresAt = Date.now() + 60_000
  bindAppCacheGatewaySession(req, 'fixture-tenant', 'gateway-session-1', expiresAt)
  const issued = data(await route(web)(url, req, {}))
  assert.equal(issued.company, 'store')
  assert.equal(issued.expiresAt, expiresAt)
  assert.equal(issued.renewable, false)
  assert.equal(Buffer.from(issued.cacheKey, 'base64url').byteLength, 32)
  req.headers['sec-fetch-site'] = 'cross-site'
  assert.equal((await route(web)(url, req, {})).status, 403)

  // The gateway names the person, who may have accounts of one name, or of several, in its tenants.
  const through = async (tenant: string, subject: string, userId = 'operator') => {
    const signedIn = request()
    bindAppCacheGatewaySession(signedIn, tenant, 'gateway-session-1', expiresAt, subject)
    return data(await route({ ...web, userId }, 'commerce', tenant)(url, signedIn, {}))
  }
  const here = await through('first', 'person-1')
  assert.equal(here.draftOwner, createHash('sha256').update('person-1').digest('base64url'))
  const elsewhere = await through('second', 'person-1', 'manager')
  assert.equal(elsewhere.draftOwner, here.draftOwner, 'one sign-out covers every tenant of the person')
  assert.notEqual(elsewhere.draftKey, here.draftKey)
  assert.notEqual((await through('second', 'person-2')).draftOwner, here.draftOwner)

  const expired = request()
  bindAppCacheGatewaySession(expired, 'fixture-tenant', 'gateway-session-1', Date.now() - 1)
  assert.equal((await route(web)(url, expired, {})).status, 401)
})
