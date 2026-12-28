import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  clearHref,
  firstPages,
  groupPageOf,
  listHref,
  queryOf,
} from '../packages/faifosuite/src/modules/partner_backend/screens/partners/query.ts'

const at = (search: string) => new URL(`https://x.test/admin/partner/partners${search}`)

test('partner list: an address saved before the client list still names the same list', () => {
  assert.deepEqual(queryOf(at('?q=Minh&role=supplier&archived=1&groupBy=state&page=3&cols=id&lang=vi')), {
    q: 'Minh',
    role: 'supplier',
    archived: true,
    groupBy: 'state',
    sort: { key: 'name', dir: 'asc' },
    page: 3,
    cols: ['id'],
    closed: [],
  })
})

test('partner list: a value the list does not know is ignored, not sent on', () => {
  const query = queryOf(at('?role=owner&groupBy=city&sort=secret&dir=up&page=-4'))
  assert.equal(query.role, null)
  assert.equal(query.groupBy, null)
  assert.deepEqual(query.sort, { key: 'name', dir: 'asc' })
  assert.equal(query.page, 1)
  assert.equal(groupPageOf(at('?page.company=x'), 'company'), 1)
  assert.equal(groupPageOf(at('?page.company=2'), 'company'), 2)
})

test('partner list: a new order starts every page over and keeps the filters', () => {
  const url = at('?q=Minh&groupBy=kind&page=2&page.company=3&lang=en')
  assert.equal(
    listHref(url, { ...firstPages(url), sort: 'email', dir: 'desc' }),
    '/admin/partner/partners?q=Minh&groupBy=kind&lang=en&sort=email&dir=desc',
  )
})

test('partner list: clearing keeps the language, the scope and the chosen columns', () => {
  const cleared = new URL(
    clearHref(at('?q=Minh&role=customer&archived=1&page=2&cols=id&lang=en&company=c1&branch=b1')),
    'https://x.test',
  )
  assert.deepEqual(Object.fromEntries(cleared.searchParams), {
    lang: 'en',
    company: 'c1',
    branch: 'b1',
    cols: 'id',
  })
})
