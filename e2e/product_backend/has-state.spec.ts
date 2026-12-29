import type { Page } from '@playwright/test'
import { DESKTOP, expect, listReady, signIn, test } from './support.js'

test.use({ viewport: DESKTOP, locale: 'vi-VN' })

/**
 * Styles that depend on what else a region holds read a flag the region sets on itself. These cases
 * replace content at run time and check what the styled element computes, both ways.
 */
const TABLE =
  '<div data-ui="table-scroll" class="fd-table-scroll" id="probe"><table data-ui="table" class="fd-table"></table></div>'

const fill = (page: Page, selector: string, html: string) =>
  page.locator(selector).evaluate((element, markup) => {
    element.innerHTML = markup
  }, html)

const style = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property)

test('a pane with a form page or a record workspace keeps the tables beside it framed', async ({ page }) => {
  await signIn(page, 'admin', '/admin/product/templates')
  await listReady(page)
  const content = '[data-ui="content"]'
  const radius = () => style(page, '#probe', 'border-top-left-radius')

  await fill(page, content, TABLE)
  expect(await radius()).toBe('0px')
  for (const beside of [
    '<div data-ui="form-page" class="fd-form-page"></div>',
    '<div><div data-ui="record-workspace" class="ks-record-workspace"></div></div>',
  ]) {
    await fill(page, content, TABLE + beside)
    expect(await radius()).not.toBe('0px')
    await fill(page, content, TABLE)
    expect(await radius()).toBe('0px')
  }
})

test('product record styles follow the media panel and the attribute lines', async ({ page }) => {
  await signIn(page, 'admin', '/admin/product/templates')
  await listReady(page)
  const workspace = (body: string) =>
    `<div data-ui="record-workspace" class="ks-record-workspace"><div data-ui="record-top" class="ks-record-top" id="top"></div>` +
    `<div data-ui="record-body" class="ks-record-body"><div data-ui="stack" class="fd-stack" id="stack">${body}</div></div></div>`
  const content = '[data-ui="content"]'

  await fill(page, content, workspace(''))
  const plain = await style(page, '#top', 'padding-left')
  await fill(page, content, workspace('<div data-ui="media" class="ks-media"></div>'))
  expect(await style(page, '#top', 'padding-left')).toBe('20px')
  expect(plain).not.toBe('20px')
  await fill(page, content, workspace('<form action="/x/attribute-lines"></form>'))
  expect(await style(page, '#top', 'padding-left')).toBe('20px')
  expect(await style(page, '#stack', 'row-gap')).toBe('12px')
  await fill(page, content, workspace(''))
  expect(await style(page, '#top', 'padding-left')).toBe(plain)
})

test('the record aside is shorter only under a topbar that holds something', async ({ page }) => {
  await signIn(page, 'admin', '/admin/product/templates')
  await listReady(page)
  const slot = '[data-ket-slot="backend.topbar"]'
  await fill(
    page,
    '[data-ui="content"]',
    '<aside data-ui="record-aside" class="ks-record-aside" id="aside"></aside>',
  )
  const measure = async (topbar: string) => {
    await fill(page, slot, topbar)
    return page.locator('#aside').evaluate((element) => {
      const value = getComputedStyle(element).maxHeight
      const probe = document.createElement('div')
      probe.style.height = value
      document.body.append(probe)
      const pixels = probe.getBoundingClientRect().height
      probe.remove()
      return pixels
    })
  }
  const without = await measure('')
  expect(await measure('<header data-ui="topbar" class="ks-topbar"></header>')).toBe(without)
  expect(
    await measure(
      '<header data-ui="topbar" class="ks-topbar"><h1 data-ui="title" class="ks-title">A</h1></header>',
    ),
  ).toBeLessThan(without)
  expect(await measure('<header data-ui="topbar" class="ks-topbar"></header>')).toBe(without)
})

test('attribute lines outweigh a media panel by one type selector, as before', async ({ page }) => {
  await signIn(page, 'admin', '/admin/product/templates')
  await listReady(page)
  // Later rules of the same layer, as heavy as the media selectors: they win over those only.
  const parts: [string, string][] = [
    ['record-top', '[data-ui="record-top"]'],
    ['record-navigation', '[data-ui="record-navigation"]'],
    ['record-body', '[data-ui="record-body"]'],
    ['section', '[data-ui="section"]'],
    ['surface', '[data-ui="section"] > [data-ui="section-body"] > [data-ui="surface"]'],
  ]
  await page.addStyleTag({
    content: `@layer faifo.app { ${parts
      .map(([, part]) => `[data-ui="record-workspace"][data-ui] ${part} { padding-left: 3px }`)
      .join(' ')} }`,
  })
  const workspace = (extra: string) =>
    '<div data-ui="record-workspace" class="ks-record-workspace"><div data-ui="record-top" class="ks-record-top"></div><div data-ui="record-navigation" class="ks-record-navigation"></div>' +
    '<div data-ui="record-body" class="ks-record-body"><div data-ui="stack" class="fd-stack"><div data-ui="section" class="fd-section"><div data-ui="section-body" class="fd-section-body">' +
    `<div data-ui="surface" class="fd-surface">${extra}</div></div></div></div></div></div>`
  for (const width of [DESKTOP.width, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await fill(page, '[data-ui="content"]', workspace('<div data-ui="media" class="ks-media"></div>'))
    for (const [hook] of parts)
      expect(await style(page, `[data-ui="content"] [data-ui="${hook}"]`, 'padding-left')).toBe('3px')
    await fill(page, '[data-ui="content"]', workspace('<form action="/x/attribute-lines"></form>'))
    for (const [hook] of parts)
      expect(await style(page, `[data-ui="content"] [data-ui="${hook}"]`, 'padding-left')).not.toBe('3px')
  }
})
