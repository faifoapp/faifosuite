import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import type { TestClient } from '@faifoapp/ketjs/testing'
import { bootWebsiteStudio } from './fixtures/website-studio.ts'

test('the Studio names people and categories, and never shows an account id in their place', async (t) => {
  const { app, fixture } = await bootWebsiteStudio(undefined, { deployment: 'commerce' })
  t.after(() => app.close())
  const login = async (user: string, password: string) => {
    const client = app.client.anonymous()
    await client.login({ login: user, password })
    return client
  }
  const call = async (client: TestClient, name: string, input: Row = {}) => {
    const response = await client.post(`/website/api/${name}`, JSON.stringify(input), {
      headers: { 'content-type': 'application/json' },
    })
    const body = (await response.json()) as { ok: boolean; value: Row }
    assert.equal(response.status, 200, JSON.stringify(body))
    return body.value
  }
  // More categories than one read answers, all sorted before the post's own.
  for (let index = 0; index < 101; index++)
    await fixture('website.saveTerm', {
      id: `early-${index}`,
      siteId: 'site-a',
      taxonomy: 'website.category',
      name: `A ${String(index).padStart(3, '0')}`,
      slug: `a-${index}`,
    })
  await fixture('website.saveTerm', {
    id: 'guides',
    siteId: 'site-a',
    taxonomy: 'website.category',
    name: 'Hướng dẫn',
    slug: 'huong-dan',
  })
  const editor = await login('studio-editor', 'studio-local')
  const boot = await call(editor, 'website_studio.bootstrap', { site: 'site-a' })
  assert.deepEqual(
    [(boot.actor as Row).id, (boot.actor as Row).name],
    ['studio-editor', 'Website editor'],
    'the account menu and a new post start from the person’s name',
  )
  await call(editor, 'website.saveEntry', {
    id: 'named-post',
    siteId: 'site-a',
    type: 'post',
    slug: 'named-post',
    path: '/tin-tuc/named-post',
    title: 'Bài có tên',
    category: 'guides',
    layout: [],
    expectedRevisionId: null,
  })

  const posts = async (client: TestClient) =>
    (
      (await call(client, 'website.listEntries', { siteId: 'site-a', type: 'post', page: 1 })).rows as Row[]
    )[0]!
  const history = async (client: TestClient) =>
    ((await call(client, 'website_studio.entryHistory', { id: 'named-post' })).revisions as Row[])[0]!

  // An editor may not read staff accounts: the row has no name rather than an id.
  assert.deepEqual([(await posts(editor)).updatedBy, (await posts(editor)).categoryTitle], ['', 'Hướng dẫn'])
  assert.equal((await history(editor)).updatedBy, '')

  await fixture('user.createUser', {
    id: 'studio-owner',
    login: 'studio-owner',
    password: 'studio-local',
    name: 'Chủ cửa hàng',
    defaultCompanyId: 'studio-a',
    superuser: true,
  })
  await fixture('user.grantCompany', { id: 'owner-a', userId: 'studio-owner', companyId: 'studio-a' })
  const owner = await login('studio-owner', 'studio-local')
  assert.equal((await posts(owner)).updatedBy, 'Website editor')
  assert.equal((await history(owner)).updatedBy, 'Website editor')
})
