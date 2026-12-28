import type { Browser, Page } from '@playwright/test'
import { DESKTOP, expect, recordReady, signIn, test } from './support.js'

// A form the server draws can be sent before any script runs. Its number fields are served plain, so
// an untouched amount keeps its value; once the runtime runs they read in the reader's marks. A screen
// only the browser draws has no field to send before that.

test.use({ viewport: DESKTOP, locale: 'vi-VN' })

/** The same signed-in person with scripts off. */
const withoutScripts = async (page: Page, browser: Browser) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
    baseURL: new URL(page.url()).origin,
    viewport: DESKTOP,
  })
  return context.newPage()
}

/** Sends the form holding `field` as the browser itself would, with or without scripts. */
const send = async (page: Page, field: string, options: { unchecked?: boolean } = {}) => {
  const answered = page.waitForResponse((response) => response.request().method() === 'POST')
  await page.locator(`[name="${field}"]`).evaluate((element, unchecked) => {
    const form = (element as HTMLInputElement).form!
    form.noValidate = unchecked
    form.requestSubmit()
  }, options.unchecked === true)
  const response = await answered
  await page.waitForLoadState()
  return response.status()
}

const amount = (page: Page, name: string) => page.locator(`input[name="${name}"]`)
const paymentRow = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name })

test('a payment sent before scripts run keeps its amount, and reads 28.000 once they do', async ({
  page,
  browser,
  ui,
}) => {
  ui.allow(/422|400/, 'the form is sent once without its account, to have the server draw it with an amount')
  await signIn(page, 'admin', '/admin/accounting/payments')
  const plain = await withoutScripts(page, browser)

  await plain.goto('/admin/accounting/payments/new?lang=vi')
  await plain.locator('[name="name"]').fill('PT-NO-JS')
  await amount(plain, 'amount').fill('225000')
  await send(plain, 'amount', { unchecked: true })
  await expect(amount(plain, 'amount')).toHaveValue('225000')
  await plain.locator('[name="destinationAccountId"]').selectOption('acc-131')
  await send(plain, 'amount')
  await page.goto('/admin/accounting/payments?lang=vi')
  await expect(paymentRow(page, 'PT-NO-JS')).toContainText('225.000')

  // The limit that stays: marks typed before any script runs are read as a plain decimal.
  await plain.goto('/admin/accounting/payments/new?lang=vi')
  await plain.locator('[name="name"]').fill('PT-TYPED')
  await plain.locator('[name="destinationAccountId"]').selectOption('acc-131')
  await amount(plain, 'amount').fill('28.000')
  await send(plain, 'amount')
  await page.goto('/admin/accounting/payments?lang=vi')
  await expect(paymentRow(page, 'PT-TYPED')).not.toContainText('28.000')

  await page.goto('/admin/accounting/payments/new?lang=vi')
  await page.locator('[name="name"]').fill('PT-JS')
  await page.locator('[name="destinationAccountId"]').selectOption('acc-131')
  await amount(page, 'amount').fill('28.000')
  await amount(page, 'amount').blur()
  await expect(amount(page, 'amount')).toHaveValue('28.000')
  await send(page, 'amount')
  await page.goto('/admin/accounting/payments?lang=vi')
  await expect(paymentRow(page, 'PT-JS')).toContainText('28.000')
  await plain.context().close()
})

for (const lang of ['vi', 'en'] as const) {
  const written = lang === 'vi' ? '1.500.000' : '1,500,000'

  test(`a room price sent without scripts keeps its value (${lang})`, async ({ page, browser, ui }) => {
    ui.allow(/422|400/, 'the form is sent once without its name, to have the server draw it with a price')
    const path = `/admin/hospitality/room-types/new?lang=${lang}`
    await signIn(page, 'admin', path, lang)
    const plain = await withoutScripts(page, browser)

    await plain.goto(path)
    await plain.locator('[name="code"]').fill(`NOJS-${lang}`)
    await amount(plain, 'baseRate').fill('1500000')
    await send(plain, 'baseRate', { unchecked: true })
    // The server drew the form again: the price is the plain decimal, in either language.
    await expect(amount(plain, 'baseRate')).toHaveValue('1500000')
    await plain.locator('[name="name"]').fill(`No script ${lang}`)
    expect(await send(plain, 'baseRate')).toBeLessThan(400)

    await page.goto(`/admin/hospitality/room-types?lang=${lang}`)
    await page.getByText(`No script ${lang}`).first().click()
    await expect(amount(page, 'baseRate')).toHaveValue(written)
    await plain.context().close()
  })
}

test('a point of sale form keeps its amount without scripts and through a client redraw', async ({
  page,
  browser,
  ui,
}) => {
  ui.allow(/422|400/, 'the form is sent once without its name, to have it drawn again with an amount')
  const path = '/admin/pos/configurations/new?lang=vi'
  const difference = 'maximumDifference'
  const fillRest = async (target: Page, name: string) => {
    await target.locator('input[name="name"]').fill(name)
    await target.locator('select[name="revenueAccountId"]').first().selectOption('acc-511', { force: true })
  }
  await signIn(page, 'admin', path)
  const plain = await withoutScripts(page, browser)

  await plain.goto(path)
  await amount(plain, difference).fill('150000')
  await send(plain, difference, { unchecked: true })
  await expect(amount(plain, difference)).toHaveValue('150000')
  await fillRest(plain, 'Quầy không JS')
  expect(await send(plain, difference)).toBeLessThan(400)
  await page.goto('/admin/pos/configurations?lang=vi')
  await expect(page.getByRole('row').filter({ hasText: 'Quầy không JS' })).toContainText('150.000')

  await page.goto(path)
  await recordReady(page)
  await amount(page, difference).fill('28.000')
  await amount(page, difference).blur()
  // Refused without a name: the view draws the field again with the plain decimal it holds.
  await page.getByRole('button', { name: 'Lưu điểm bán' }).click()
  await expect(amount(page, difference)).toHaveValue('28.000')
  await fillRest(page, 'Quầy có JS')
  await page.getByRole('button', { name: 'Lưu điểm bán' }).click()
  await expect(page).not.toHaveURL(/\/new/)
  await page.goto('/admin/pos/configurations?lang=vi')
  await expect(page.getByRole('row').filter({ hasText: 'Quầy có JS' })).toContainText('28.000')
  await plain.context().close()
})

test('a product price has no field before scripts run, and saves 150.000 as typed', async ({
  page,
  browser,
}) => {
  const path = '/admin/product/templates/sunscreen-gel'
  await signIn(page, 'admin', path)
  const plain = await withoutScripts(page, browser)
  await plain.goto(path)
  await expect(plain.locator('input[name="listPrice"]')).toHaveCount(0)

  const price = page.getByRole('textbox', { name: 'Giá bán' })
  await price.fill('150.000')
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await page.reload()
  await expect(price).toHaveValue('150.000')
  // Sent again untouched.
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await page.reload()
  await expect(price).toHaveValue('150.000')
  await plain.context().close()
})

test('a supplier price has no field before scripts run, and saves 150.000 as typed', async ({
  page,
  browser,
}) => {
  const path = '/admin/purchase/vendor-pricelists/new'
  await signIn(page, 'admin', path)
  const plain = await withoutScripts(page, browser)
  await plain.goto(path)
  await expect(plain.locator('input[name="price"]')).toHaveCount(0)

  const choose = async (field: string, option: string | RegExp) => {
    await page.getByRole('combobox', { name: field, exact: true }).click()
    await page.getByRole('option', { name: option }).first().click()
  }
  await choose('Nhà cung cấp', 'Commerce accountant')
  await choose('Mẫu sản phẩm', /Gel chống nắng/)
  await page.getByRole('combobox', { name: 'Đơn vị tính' }).selectOption({ label: 'Cái' })
  const price = page.getByRole('textbox', { name: 'Đơn giá' })
  await price.fill('150.000')
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page).not.toHaveURL(/\/new/)
  await page.reload()
  await expect(price).toHaveValue('150.000')
  // Sent again untouched.
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await page.reload()
  await expect(price).toHaveValue('150.000')
  await plain.context().close()
})

test('a price rule has no field before scripts run, and saves 150.000 as typed', async ({
  page,
  browser,
}) => {
  // Cells of a rule row, in the grid's column order.
  const FIXED = 9
  const path = '/admin/pricing/pricelists/retail'
  await signIn(page, 'admin', path)
  const plain = await withoutScripts(page, browser)
  await plain.goto(path)
  await expect(plain.locator('main form[method="post"] input:not([type="hidden"])')).toHaveCount(0)

  const record = page.locator('[data-ui="record-page"]')
  const rules = record.getByRole('grid', { name: 'Quy tắc giá' })
  await record.getByRole('button', { name: 'Thêm quy tắc' }).click()
  await page
    .getByRole('listbox', { name: 'Áp dụng cho' })
    .getByRole('option', { name: 'Tất cả sản phẩm' })
    .click()
  const added = rules.getByRole('row').last()
  await added.getByRole('gridcell').nth(FIXED).dblclick()
  // The editor opens holding the cell's zero: take it all, as a person retyping the price does.
  await page.locator('[data-ui="fg-editor"]').fill('150.000')
  await page.keyboard.press('Enter')
  await record.getByRole('button', { name: 'Lưu', exact: true }).click()
  await page.reload()
  await expect(rules.getByRole('row').filter({ hasText: '150.000' })).toHaveCount(1)
  // Sent again untouched.
  await record.getByRole('button', { name: 'Lưu', exact: true }).click()
  await page.reload()
  await expect(rules.getByRole('row').filter({ hasText: '150.000' })).toHaveCount(1)
  await plain.context().close()
})
