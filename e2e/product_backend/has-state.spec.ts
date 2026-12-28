import type { Page } from '@playwright/test'
import { DESKTOP, expect, listReady, signIn, test } from './support.js'

test.use({ viewport: DESKTOP, locale: 'vi-VN' })

/**
 * Styles that depend on what else a region holds read a flag the region sets on itself. These cases
 * replace content at run time and check what the styled element computes, both ways.
 */
const TABLE = '<div data-ui="table-scroll" id="probe"><table data-ui="table"></table></div>'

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
    '<div data-ui="form-page"></div>',
    '<div><div data-ui="record-workspace"></div></div>',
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
    `<div data-ui="record-workspace"><div data-ui="record-top" id="top"></div>` +
    `<div data-ui="record-body"><div data-ui="stack" id="stack">${body}</div></div></div>`
  const content = '[data-ui="content"]'

  await fill(page, content, workspace(''))
  const plain = await style(page, '#top', 'padding-left')
  await fill(page, content, workspace('<div data-ui="media"></div>'))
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
  await fill(page, '[data-ui="content"]', '<aside data-ui="record-aside" id="aside"></aside>')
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
  expect(await measure('<header data-ui="topbar"></header>')).toBe(without)
  expect(await measure('<header data-ui="topbar"><h1 data-ui="title">A</h1></header>')).toBeLessThan(without)
  expect(await measure('<header data-ui="topbar"></header>')).toBe(without)
})
