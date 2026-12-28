import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { callFn, compose, migrateOne, sqliteAdapter } from '@faifoapp/ketjs'
import { postgresAdapter } from '@faifoapp/ketjs-postgres'
import { address, company, oauth, partner, user } from 'faifosuite'
import { adminUrl, live } from './postgres-live.ts'

// Two providers of one issuer are two sign-in portals in front of the same people.

const ISSUER = 'https://identity.example.test'
const modules = [address, partner, company, user, oauth]
type Call = <T = Record<string, unknown>>(
  name: string,
  input: Record<string, unknown>,
  actor?: string,
) => Promise<T>
type Outcome = { ok: boolean; userId?: string; created?: boolean; errors?: unknown; companies?: string[] }
type Sql = ReturnType<typeof sqliteAdapter>

const seed = async (adapter: Sql) => {
  const manifest = compose(modules, { companies: true })
  await migrateOne(adapter, manifest)
  const call: Call = <T>(name: string, input: Record<string, unknown>, actor?: string) =>
    callFn(name, input, {
      adapter,
      manifest,
      actor,
      scope: { company: 'acme', companies: ['acme'], branch: 'root:acme', branches: ['root:acme'] },
    }).then((result) => result.value as T)
  for (const [id, code] of [
    ['acme', 'ACME'],
    ['beta', 'BETA'],
  ]) {
    await call('partner.savePartner', { id: `${id}:partner`, kind: 'company', name: code })
    await call('company.saveCompany', { id, code, partnerId: `${id}:partner`, currency: 'VND' })
  }
  const portal = async (code: string, extra: Record<string, unknown> = {}) => {
    const saved = await call<Outcome>('oauth.saveProvider', {
      id: code,
      code,
      name: code,
      protocol: 'oidc',
      issuer: ISSUER,
      clientId: `${code}-client`,
      clientAuthMethod: 'none',
      scopes: 'openid profile email',
      redirectUri: `https://suite.example.test/auth/oauth/${code}/callback`,
      allowedAlgorithms: 'RS256',
      allowLinking: true,
      autoProvision: true,
      requireVerifiedEmail: false,
      defaultCompanyId: 'acme',
      active: true,
      ...extra,
    })
    assert.equal(saved.ok, true, JSON.stringify(saved.errors))
  }
  const signIn = async (code: string, subject: string, claims: Record<string, unknown> = {}) => {
    const provider = await call<Record<string, unknown>>('oauth.getProvider', { id: code })
    return call<Outcome>('oauth.resolveLogin', {
      providerId: code,
      providerUpdatedAt: provider.updatedAt,
      mode: 'login',
      issuer: provider.issuer,
      subject,
      ...claims,
    })
  }
  const users = () => adapter.all('SELECT * FROM user_user ORDER BY id')
  const identities = () => adapter.all('SELECT * FROM oauth_external_identity ORDER BY id')
  return { call, portal, signIn, users, identities }
}
type World = Awaited<ReturnType<typeof seed>>

const scenarios: Record<string, (w: World, adapter: Sql) => Promise<void>> = {
  'one issuer subject is one user through two portals, and email never joins two subjects': async (w) => {
    await w.portal('web')
    await w.portal('app', { defaultCompanyId: 'beta' })
    const claims = { email: 'person@example.test', emailVerified: true }
    const first = await w.signIn('web', 'subject-1', claims)
    const second = await w.signIn('app', 'subject-1', claims)
    assert.equal(second.ok, true)
    assert.equal(second.userId, first.userId)
    assert.notEqual(second.created, true)
    assert.equal((await w.users()).length, 1)
    assert.equal((await w.identities()).length, 2)
    // The second portal still grants what it grants a new account.
    assert.deepEqual(second.companies, ['acme', 'beta'])

    const namesake = await w.signIn('app', 'subject-2', claims)
    assert.equal(namesake.ok, true)
    assert.notEqual(namesake.userId, first.userId)
  },

  'a linked account keeps its own access, and a second user cannot be linked to its subject': async (w) => {
    await w.portal('web', { autoProvision: false })
    await w.portal('app', { defaultCompanyId: 'beta' })
    for (const id of ['operator', 'other']) {
      await w.call('user.createUser', { id, login: id, password: 'correct horse', name: id })
      await w.call('user.grantCompany', { id: `${id}:acme`, userId: id, companyId: 'acme' })
    }
    const link = (providerId: string, userId: string) =>
      w.call<Outcome>('oauth.linkIdentity', {
        id: `${providerId}:${userId}`,
        providerId,
        userId,
        subject: 'subject-1',
      })
    assert.equal((await link('web', 'operator')).ok, true)
    assert.match(JSON.stringify((await link('app', 'other')).errors), /identityConflict/)
    const through = await w.signIn('app', 'subject-1')
    assert.equal(through.userId, 'operator')
    assert.deepEqual(through.companies, ['acme'])
  },

  'a portal that does not provision still refuses an unlinked identity': async (w) => {
    await w.portal('web')
    await w.portal('closed', { autoProvision: false })
    await w.signIn('web', 'subject-1')
    assert.match(JSON.stringify((await w.signIn('closed', 'subject-1')).errors), /identityUnlinked/)
    assert.equal((await w.identities()).length, 1)
  },

  'an archived user is refused at every portal, and restoring brings both portals back': async (
    w,
    adapter,
  ) => {
    await w.portal('web')
    await w.portal('app', { defaultCompanyId: 'beta' })
    const first = await w.signIn('web', 'subject-1')
    const state = async () => ({
      users: (await w.users()).length,
      identities: (await w.identities()).length,
      memberships: (await adapter.all('SELECT * FROM user_membership')).length,
    })
    const before = await state()
    await adapter.exec(`UPDATE user_user SET active = FALSE WHERE id = '${first.userId}'`)
    for (const code of ['web', 'app'])
      assert.match(JSON.stringify((await w.signIn(code, 'subject-1')).errors), /userUnavailable/)
    assert.deepEqual(await state(), before)
    await w.call('user.createUser', { id: 'other', login: 'other', password: 'correct horse', name: 'Other' })
    await w.call('user.grantCompany', { id: 'other:acme', userId: 'other', companyId: 'acme' })
    const taken = await w.call<Outcome>('oauth.linkIdentity', {
      id: 'app-other',
      providerId: 'app',
      userId: 'other',
      subject: 'subject-1',
    })
    assert.match(JSON.stringify(taken.errors), /identityConflict/)
    await adapter.exec(`UPDATE user_user SET active = TRUE WHERE id = '${first.userId}'`)
    for (const code of ['app', 'web']) assert.equal((await w.signIn(code, 'subject-1')).userId, first.userId)
  },

  'a deleted or unlinked user leaves the subject free for a new one': async (w, adapter) => {
    for (const code of ['web', 'app', 'kiosk']) await w.portal(code)
    const first = await w.signIn('web', 'subject-1')
    await adapter.exec(`DELETE FROM user_user WHERE id = '${first.userId}'`)
    const second = await w.signIn('app', 'subject-1')
    assert.equal(second.ok, true)
    assert.notEqual(second.userId, first.userId)

    const linked = await w.signIn('web', 'subject-2')
    await adapter.exec(`UPDATE user_user SET active = FALSE WHERE id = '${linked.userId}'`)
    const link = (await w.identities()).find((row) => row.subject === 'subject-2')!
    assert.equal((await w.call<Outcome>('oauth.unlinkIdentity', { id: link.id })).ok, true)
    const fresh = await w.signIn('kiosk', 'subject-2')
    assert.equal(fresh.ok, true)
    assert.notEqual(fresh.userId, linked.userId)
  },

  'archiving while another portal signs in never leaves a second user': async (w, adapter) => {
    await w.portal('web')
    const portals = Array.from({ length: 6 }, (_, index) => `app-${index}`)
    for (const code of portals) await w.portal(code)
    for (const [round, code] of portals.entries()) {
      const first = await w.signIn('web', `subject-${round}`)
      await Promise.all([
        adapter.exec(`UPDATE user_user SET active = FALSE WHERE id = '${first.userId}'`),
        w.signIn(code, `subject-${round}`),
      ])
      assert.equal((await w.users()).length, round + 1)
    }
  },

  'a link that cannot be stored refuses the sign-in and grants nothing': async (w, adapter) => {
    await w.portal('web')
    const first = await w.signIn('web', 'subject-1')
    // The code moves to another client, so the identity ID it once produced is already taken.
    await adapter.exec(`UPDATE oauth_provider SET code = 'renamed' WHERE id = 'web'`)
    await w.portal('web', { id: 'web-2', clientId: 'web-2-client', defaultCompanyId: 'beta' })
    const provider = await w.call<Record<string, unknown>>('oauth.getProvider', { id: 'web-2' })
    const refused = await w.call<Outcome>('oauth.resolveLogin', {
      providerId: 'web-2',
      providerUpdatedAt: provider.updatedAt,
      mode: 'login',
      issuer: provider.issuer,
      subject: 'subject-1',
    })
    assert.match(JSON.stringify(refused.errors), /identityConflict/)
    assert.equal((await w.users()).length, 1)
    const memberships = await adapter.all('SELECT * FROM user_membership')
    assert.deepEqual(
      memberships.filter((row) => row.userId === first.userId).map((row) => row.companyId),
      ['acme'],
    )
  },

  'concurrent first sign-ins through several portals create one user': async (w) => {
    const portals = ['web', 'app', 'kiosk', 'desk']
    for (const code of portals) await w.portal(code)
    for (let round = 0; round < 5; round += 1) {
      const outcomes = await Promise.all(
        [...portals, ...portals].map((code) => w.signIn(code, `subject-${round}`)),
      )
      assert.ok(
        outcomes.every((outcome) => outcome.ok),
        JSON.stringify(outcomes),
      )
      assert.equal(new Set(outcomes.map((outcome) => outcome.userId)).size, 1)
    }
    assert.equal((await w.users()).length, 5)
    assert.equal((await w.identities()).length, 20)
  },

  'emailVerified never carries over to another address': async (w) => {
    await w.portal('web')
    const flag = async () => (await w.identities())[0]!.emailVerified
    const is = async (expected: boolean | null) => {
      const value = await flag()
      assert.equal(value === null ? null : Boolean(value), expected)
    }
    await w.signIn('web', 'subject-1', { email: 'one@example.test' })
    await is(null)
    await w.signIn('web', 'subject-1', { email: 'one@example.test', emailVerified: true })
    await is(true)
    await w.signIn('web', 'subject-1', { email: 'one@example.test' })
    await is(true)
    await w.signIn('web', 'subject-1')
    await is(true)
    await w.signIn('web', 'subject-1', { email: 'two@example.test' })
    await is(null)
    await w.signIn('web', 'subject-1', { email: 'three@example.test', emailVerified: false })
    await is(false)
  },

  'an account another portal of the issuer created follows the provider profile': async (w) => {
    await w.portal('web')
    await w.portal('app')
    await w.signIn('web', 'subject-1', { email: 'one@example.test', emailVerified: true })
    await w.signIn('app', 'subject-1', { email: 'two@example.test', emailVerified: true })
    assert.equal((await w.users()).length, 1)
    assert.equal((await w.users())[0]!.email, 'two@example.test')
  },
}

for (const [name, scenario] of Object.entries(scenarios)) {
  test(`oauth one user (sqlite): ${name}`, async () => {
    const adapter = sqliteAdapter()
    await adapter.open()
    try {
      await scenario(await seed(adapter), adapter)
    } finally {
      await adapter.close()
    }
  })

  test(`oauth one user (postgres): ${name}`, live, async () => {
    const database = `oauth_one_user_${randomBytes(6).toString('hex')}`
    const admin = postgresAdapter(adminUrl.toString(), { max: 1 })
    try {
      await admin.open()
      await admin.exec(`CREATE DATABASE ${database}`)
      const url = new URL(adminUrl)
      url.pathname = `/${database}`
      const adapter = postgresAdapter(url.toString(), { max: 8 }) as unknown as Sql
      try {
        await adapter.open()
        await scenario(await seed(adapter), adapter)
      } finally {
        await adapter.close()
        await admin.exec(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`)
      }
    } finally {
      await admin.close()
    }
  })
}
