import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { bootWebsiteStudio } from './fixtures/website-studio.ts'

test('public Studio delivery uses live site style, native menu and server-rendered LiveDoc', async (t) => {
  const { app, fixture } = await bootWebsiteStudio(undefined, { worker: true, deployment: 'commerce' })
  t.after(() => app.close())
  await fixture('website.saveDomain', {
    id: 'public-domain',
    siteId: 'site-a',
    host: '127.0.0.1',
    primary: true,
  })
  await fixture('website_menu.addMenuItem', {
    id: 'home',
    siteId: 'site-a',
    label: 'Trang chủ',
    href: '/',
    position: 0,
  })
  await fixture('website_menu.addMenuItem', {
    id: 'child',
    siteId: 'site-a',
    label: 'Bài viết',
    href: '/post',
    parentId: 'home',
    position: 1,
  })
  const style = await fixture('website.saveStudioStyle', {
    siteId: 'site-a',
    expectedRevisionId: 'initial',
    values: { preset: 'hotel', footer: 'Published footer' },
  })
  const saved = await fixture('website.saveEntry', {
    id: 'public-post',
    siteId: 'site-a',
    type: 'website.post',
    slug: 'post',
    path: '/post',
    title: 'Bài viết thử',
    fields: {
      bodyDoc: JSON.stringify([
        { type: 'p', delta: [{ insert: 'Nội dung public <script>not code</script>' }] },
      ]),
    },
    layout: [],
  })
  await fixture('website.publishEntry', { id: 'public-post', expectedRevisionId: saved.revisionId })
  const anonymous = app.client.anonymous()
  const response = await anonymous.get('/post')
  assert.equal(response.status, 200)
  const first = (await response.text()).replace(/<!--.*?-->/g, '')
  assert.match(first, /data-theme-preset="hotel"/)
  assert.match(first, /Published footer/)
  assert.match(first, /Nội dung public &lt;script&gt;not code&lt;\/script&gt;/)
  assert.match(first, /href="\/post"[^>]*>Bài viết/)
  assert.doesNotMatch(first, /<script>not code/)
  assert.match(first, /public\.css/)
  assert.equal((await anonymous.get('/_ket/asset/website_backend/public.css')).status, 200)
  const changed = await fixture('website.saveStudioStyle', {
    siteId: 'site-a',
    expectedRevisionId: style.revisionId,
    values: { preset: 'default', footer: 'Scheduled footer' },
  })
  const updatedStyle = await (await anonymous.get('/post')).text()
  assert.match(updatedStyle, /Scheduled footer/)
  assert.match(updatedStyle, /data-theme-preset="default"/)
  await fixture('website.publishEntry', {
    id: 'public-post',
    expectedRevisionId: saved.revisionId,
    publishAt: new Date(Date.now() + 3600000).toISOString(),
  })
  await fixture('website.saveStudioStyle', {
    siteId: 'site-a',
    expectedRevisionId: changed.revisionId,
    values: { footer: 'Latest site footer' },
  })
  await app.fixture.withTenant('', async ({ adapter }) => {
    await adapter.run(
      `UPDATE website_entry SET "publishAt" = '2000-01-01T00:00:00Z' WHERE id = 'public-post'`,
    )
    await adapter.run(
      `UPDATE ket_job SET scheduled_at = '2000-01-01T00:00:00Z' WHERE job = 'website.publishScheduled' AND state IN ('scheduled', 'available', 'retryable')`,
    )
  })
  await app.drainJobs()
  const delivered = await (await anonymous.get('/post')).text()
  assert.match(delivered, /Latest site footer/)
  assert.match(delivered, /data-theme-preset="default"/)
  assert.doesNotMatch(delivered, /Scheduled footer/)
  await fixture(
    'website.saveDomain',
    { id: 'ambiguous', siteId: 'site-b', host: '127.0.0.1', primary: true },
    'studio-b',
  )
  assert.doesNotMatch(await (await anonymous.get('/post')).text(), /Latest site footer|Nội dung public/)
})

test('every public page has one h1: a hero, else its first headed section, else the post title', async (t) => {
  const { app, fixture } = await bootWebsiteStudio(undefined, { deployment: 'commerce' })
  t.after(() => app.close())
  await fixture('website.saveDomain', { id: 'titles', siteId: 'site-a', host: '127.0.0.1', primary: true })
  const publish = async (path: string, type: string, title: string, layout: Row[], fields: Row = {}) => {
    const id = `titles${path.replaceAll('/', '-')}`
    const saved = await fixture('website.saveEntry', {
      id,
      siteId: 'site-a',
      type: `website.${type}`,
      slug: path.slice(1),
      path,
      title,
      layout,
      fields,
    })
    await fixture('website.publishEntry', { id, expectedRevisionId: saved.revisionId })
  }
  const text = (id: string, heading: string) => ({
    id,
    type: 'website.rich_text',
    settings: { heading, body: 'Nội dung' },
  })
  const hero = { id: 'section-hero', type: 'website.hero', settings: { heading: 'Tiêu đề lớn' } }
  await publish('/text', 'page', 'Trang chữ', [
    text('section-one', 'Mục đầu'),
    text('section-two', 'Mục sau'),
  ])
  await publish('/hero', 'page', 'Trang hero', [text('section-one', 'Mục đầu'), hero])
  await publish('/empty-post', 'post', 'Bài chưa có nội dung', [])
  await publish('/legacy-post', 'post', 'Bài cũ', [text('section-one', 'Mục của bài cũ')])
  await publish('/post', 'post', 'Bài đủ', [], {
    bodyDoc: JSON.stringify([{ type: 'p', delta: [{ insert: 'Thân bài' }] }]),
  })
  const anonymous = app.client.anonymous()
  const titles = async (path: string) => {
    const response = await anonymous.get(path)
    assert.equal(response.status, 200)
    const html = (await response.text()).replace(/<!--.*?-->/g, '')
    return [...html.matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)].map((match) => match[1])
  }
  assert.deepEqual(await titles('/text'), ['Mục đầu'])
  assert.deepEqual(await titles('/hero'), ['Tiêu đề lớn'])
  assert.deepEqual(await titles('/empty-post'), ['Bài chưa có nội dung'], 'not a blank page')
  assert.deepEqual(await titles('/legacy-post'), ['Mục của bài cũ'])
  assert.deepEqual(await titles('/post'), ['Bài đủ'])
})
