// A tab drawn for one company writes after another tab moved the session to a second one (T-73). The page
// names the company it was drawn for; the server compares it with the session's and refuses the write.
import assert from 'node:assert/strict'
import { request as httpRequest } from 'node:http'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import {
  COMPANY_CHANGED,
  DRAWN_COMPANY_CHECK,
  DRAWN_COMPANY_COOKIE,
  DRAWN_COMPANY_HEADER,
} from '../packages/faifosuite/src/ui/drawn-company.ts'

const PROGRAMS = '/admin/loyalty/programs/new?type=promotion'

const boot = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const seed = (name: string, input: Record<string, unknown>) =>
    app.fixture.call<Row>(name, input, { scope: { company: 'old', branches: null } })
  for (const id of ['old', 'new']) {
    await seed('partner.savePartner', { id: `${id}:partner`, kind: 'company', name: `Company ${id}` })
    await seed('company.saveCompany', {
      id,
      code: id.toUpperCase(),
      partnerId: `${id}:partner`,
      currency: 'VND',
    })
  }
  await seed('partner.savePartner', { id: 'customer', kind: 'company', name: 'Customer' })
  await seed('user.createUser', {
    id: 'admin',
    login: 'admin',
    password: 'correct horse',
    name: 'Administrator',
    defaultCompanyId: 'old',
    superuser: true,
  })
  for (const id of ['old', 'new'])
    await seed('user.grantCompany', { id: `admin:${id}`, userId: 'admin', companyId: id })
  await app.client.login({ login: 'admin', password: 'correct horse' })

  const headers = (drawn?: string, extra: Record<string, string> = {}) => ({
    accept: 'application/json',
    ...(drawn === undefined ? {} : { [DRAWN_COMPANY_HEADER]: drawn }),
    ...extra,
  })
  /** Calls a function the way a page does, naming the company the page was drawn for. */
  const call = async (name: string, input: Row, drawn?: string, key?: string) => {
    const response = await app.client.post(`/_ket/fn/${name}`, JSON.stringify(input), {
      headers: headers(drawn, {
        'content-type': 'application/json',
        ...(key ? { 'idempotency-key': key } : {}),
      }),
    })
    return { status: response.status, body: (await response.json()) as Row & { value: Row } }
  }
  const work = async (companyId: string, drawn?: string) => {
    const response = await app.client.post(
      '/admin/context',
      new URLSearchParams({
        action: 'save',
        companyId,
        branchId: `root:${companyId}`,
        [`branch.root:${companyId}`]: '1',
      }),
      { headers: headers(drawn), redirect: 'manual' },
    )
    assert.equal(response.status, 303)
    assert.equal(await company(), companyId)
  }
  const company = async () => (await app.client.json<{ company: string }>('/whoami')).company
  /** What each company holds, read beside the session. */
  const inEach = async (name: string, input: Row = {}) => {
    const read = async (id: string) =>
      (await app.fixture.call<unknown>(name, input, { scope: { company: id, branches: null } })).value
    return { old: await read('old'), new: await read('new') }
  }
  const note = async () => {
    const terms = await inEach('partner.getTerms', { partnerId: 'customer' })
    return { old: (terms.old as Row | null)?.note ?? null, new: (terms.new as Row | null)?.note ?? null }
  }
  const terms = (id: string, note: string) => ({ id, partnerId: 'customer', note })
  return { app, call, work, company, inEach, note, terms, headers }
}

const refused = (answer: { status: number; body: Row }) => {
  assert.equal(answer.status, 409, JSON.stringify(answer.body))
  assert.equal(answer.body.module, COMPANY_CHANGED)
}

test('a write from a page of the company before is refused before anything runs', async (t) => {
  const { app, call, work, company, inEach, note, terms, headers } = await boot(t)
  assert.equal((await call('partner.saveTerms', terms('t-old', 'old'), 'old', 'k-match')).status, 200)
  assert.deepEqual(await note(), { old: 'old', new: null }, 'the same company writes')

  await work('new')
  refused(await call('partner.saveTerms', terms('t-stale', 'stale'), 'old', 'k-stale'))
  refused(await call('sale.saveTag', { id: 'tag', name: 'Stale' }, 'old', 'k-tag'))
  assert.deepEqual(await note(), { old: 'old', new: null })
  assert.deepEqual(await inEach('sale.listTags'), { old: [], new: [] })
  assert.equal(await company(), 'new', 'the company named is not taken')

  // The key was not used up: the same request goes through once the page is right.
  const again = await call('partner.saveTerms', terms('t-stale', 'stale'), 'new', 'k-stale')
  assert.equal(again.body.value.ok, true, JSON.stringify(again.body))
  assert.deepEqual(await note(), { old: 'old', new: 'stale' })

  // A company the reader has no part in, or that does not exist, is only a mismatch too.
  refused(await call('partner.saveTerms', terms('t-stale', 'x'), 'nowhere', 'k-nowhere'))
  assert.equal(await company(), 'new')

  // A route of a module's own, sent by a page and by the browser itself.
  const program = () => new URLSearchParams({ name: 'Stale program', programType: 'promotion' })
  const route = await app.client.post(PROGRAMS, program(), { headers: headers('old'), redirect: 'manual' })
  refused({ status: route.status, body: (await route.json()) as Row })
  const post = (cookie: string, mode: string) =>
    new Promise<number>((resolve, reject) => {
      const target = new URL(PROGRAMS, app.baseUrl)
      const sent = httpRequest(
        target,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            'sec-fetch-mode': mode,
            origin: target.origin,
            cookie: [app.client.jar.header(), cookie].filter(Boolean).join('; '),
          },
        },
        (response) => {
          response.resume()
          response.on('end', () => resolve(response.statusCode ?? 0))
        },
      )
      sent.on('error', reject)
      sent.end(program().toString())
    })
  assert.equal(await post(`${DRAWN_COMPANY_COOKIE}=old`, 'navigate'), 409)
  const programs = JSON.stringify(await inEach('loyalty.program.list'))
  assert.doesNotMatch(programs, /Stale program/)
  assert.notEqual(await post(`${DRAWN_COMPANY_COOKIE}=new`, 'navigate'), 409)
  // The cookie is for the browser's own post only: a request of a page answers for itself.
  assert.notEqual(await post(`${DRAWN_COMPANY_COOKIE}=old`, 'cors'), 409)
})

test('a request that names no company, a read and the switch itself run as before', async (t) => {
  const { app, call, work, company, note, terms, headers } = await boot(t)
  await work('new', 'new')
  assert.equal(
    (await call('partner.saveTerms', terms('t-1', 'no name'), undefined, 'k-1')).body.value.ok,
    true,
  )
  assert.equal((await call('partner.saveTerms', terms('t-1', 'empty'), '', 'k-2')).body.value.ok, true)
  assert.deepEqual(await note(), { old: null, new: 'empty' })

  const read = await call('partner.getTerms', { partnerId: 'customer' }, 'old')
  assert.equal(read.body.value.note, 'empty', 'a function that only reads answers, by POST too')
  const page = await app.client.get('/admin/context', { headers: headers('old', { accept: 'text/html' }) })
  assert.equal(page.status, 200)
  assert.match(await page.text(), /data-placement="topbar"[^>]*data-working-company="new"/)

  const check = (drawn?: string) =>
    app.client.post(DRAWN_COMPANY_CHECK, null, { headers: headers(drawn) }).then(({ status }) => status)
  assert.deepEqual([await check('new'), await check(), await check('old')], [204, 204, 409])
  // A page that read on after the change asks which company that is, whatever it was drawn for.
  const told = await app.client.get(DRAWN_COMPANY_CHECK, { headers: headers('old') })
  assert.equal(told.headers.get('cache-control'), 'no-store')
  assert.equal(((await told.json()) as Row).company, 'new')
  assert.notEqual((await app.client.anonymous().get(DRAWN_COMPANY_CHECK, { redirect: 'manual' })).status, 200)

  // A tab of the old company may still choose, and sign out.
  await work('old', 'new')
  await work('new', 'new')
  const out = await app.client.post('/logout', null, { headers: headers('old'), redirect: 'manual' })
  assert.notEqual(out.status, 409)
  assert.notEqual(await company().catch(() => null), 'new', 'signed out')
})

test('saveTerms says ok only for terms it saved in the company of the session', async (t) => {
  const { call, work, inEach, note, terms } = await boot(t)
  const save = async (id: string, text: string) =>
    (await call('partner.saveTerms', terms(id, text), undefined, crypto.randomUUID())).body.value
  const elsewhere = { ok: false, errors: [{ field: 'id', code: 'partner.error.termsElsewhere' }] }
  const ids = async () => {
    const held = await inEach('partner.getTerms', { partnerId: 'customer' })
    return { old: (held.old as Row | null)?.id ?? null, new: (held.new as Row | null)?.id ?? null }
  }

  // Only the old company has terms: its id is taken, and nothing of the new one can be saved under it.
  assert.equal((await save('t-old', 'old')).ok, true)
  await work('new')
  assert.deepEqual(await save('t-old', 'stale'), elsewhere)
  assert.deepEqual(await note(), { old: 'old', new: null })

  // Both have terms.
  assert.equal((await save('t-new', 'new')).ok, true)
  assert.deepEqual(await save('t-old', 'stale'), elsewhere)
  assert.deepEqual(await note(), { old: 'old', new: 'new' })

  // Only the new company has terms, or another tab saved the first ones: an id of its own saves them.
  const saved = await save('t-other', 'newer')
  assert.equal(saved.ok, true)
  assert.deepEqual(await note(), { old: 'old', new: 'newer' })
  assert.deepEqual(await ids(), { old: 't-old', new: saved.id }, 'the id answered is the id held')
})
