// A page that draws its own frame, list and record, on the public entries of FaifoSuite only.
import { expect, test } from '../product_backend/support.js'
import type { Page } from '@playwright/test'

const rows = (page: Page) => page.locator('[data-trial-row]')
const list = (page: Page) => page.locator('[data-trial-list]')

const open = async (page: Page, path: string) => {
  await page.goto(path)
  await page.waitForFunction(() => Boolean((globalThis as { __ketNavigation?: unknown }).__ketNavigation))
}

test('a page of rows at a time, kept in the address and read again on Back', async ({ page }) => {
  await open(page, '/trial')
  await expect(rows(page)).toHaveCount(10)
  await expect(page.locator('[data-trial-page]')).toHaveText('1/5')
  await page.locator('[data-trial-next]').click()
  await expect(page).toHaveURL(/\/trial\?page=2$/)
  await expect(rows(page).first()).toHaveText('Việc chẵn 11')
  await page.goBack()
  await expect(page).toHaveURL(/\/trial$/)
  await expect(rows(page).first()).toHaveText('Việc chẵn 01')
  await page.goForward()
  await expect(rows(page).first()).toHaveText('Việc chẵn 11')
})

test('a search keeps the old rows, and holds them, until its own arrive', async ({ page }) => {
  await open(page, '/trial')
  await expect(rows(page)).toHaveCount(10)
  await page.locator('[data-trial-search]').fill('chẵn')
  await expect(page).toHaveURL(/q=ch/)
  await expect(list(page)).toHaveAttribute('data-phase', 'loading')
  await expect(rows(page)).toHaveCount(10)
  await rows(page).nth(1).locator('a').click()
  await expect(page).toHaveURL(/\/trial\?q=/)
  await expect(page.locator('[data-trial-status]')).toHaveText('23 mục')
  await expect(rows(page).nth(1)).toHaveText('Việc chẵn 03')
  await rows(page).nth(1).locator('a').click()
  await expect(page).toHaveURL(/\/trial\/record\?id=item-3$/)
})

test('typed words are asked about before the page goes, and saving ends the question', async ({ page }) => {
  await open(page, '/trial')
  await rows(page).first().locator('a').click()
  const title = page.locator('[data-trial-form] input')
  await expect(title).toHaveValue('Việc chẵn 01')
  await expect(page.locator('[data-trial-blocks]')).toHaveText('9 loại khối')
  await title.fill('Đã sửa')
  await expect(page.locator('[data-trial-saved]')).toHaveText('Chưa lưu')

  const asked: string[] = []
  const stay = (dialog: { message: () => string; dismiss: () => Promise<void> }) => {
    asked.push(dialog.message())
    void dialog.dismiss()
  }
  page.on('dialog', stay)
  await page.getByRole('link', { name: 'Giới thiệu' }).click()
  await expect.poll(() => asked.length).toBe(1)
  await page.locator('[data-trial-back]').click()
  await expect.poll(() => asked.length).toBe(2)
  await page.goBack()
  await expect.poll(() => asked.length).toBe(3)
  await expect(page).toHaveURL(/\/trial\/record\?id=item-1$/)
  await expect(title).toHaveValue('Đã sửa')
  page.off('dialog', stay)

  await page.locator('[data-trial-form] button[type=submit]').click()
  await expect(page.locator('[data-trial-saved]')).toHaveText('Đã lưu')

  // The saved name is what a later edit is measured against, not the one the page opened with.
  await title.fill('Việc chẵn 01')
  await expect(page.locator('[data-trial-saved]')).toHaveText('Chưa lưu')
  page.on('dialog', stay)
  await page.locator('[data-trial-back]').click()
  await expect.poll(() => asked.length).toBe(4)
  page.off('dialog', stay)

  // A name wiped out is refused, not replaced by the old one.
  await title.fill('')
  await page.locator('[data-trial-form] button[type=submit]').click()
  await expect(page.locator('[data-trial-form] [role=alert]')).toHaveText('Cần nhập tên.')
  await expect(page.locator('[data-trial-saved]')).toHaveText('Chưa lưu')
  await expect(title).toHaveValue('')

  await title.fill('Đã sửa')
  await expect(page.locator('[data-trial-saved]')).toHaveText('Đã lưu')
  await page.locator('[data-trial-back]').click()
  await expect(page).toHaveURL(/\/trial$/)
  await expect(rows(page).first()).toHaveText('Đã sửa')

  // A second save goes through the same form.
  await rows(page).first().locator('a').click()
  await title.fill('Sửa lần hai')
  await page.locator('[data-trial-form] button[type=submit]').click()
  await expect(page.locator('[data-trial-saved]')).toHaveText('Đã lưu')
  await title.fill('Sửa lần ba')
  await page.locator('[data-trial-form] button[type=submit]').click()
  await expect(page.locator('[data-trial-saved]')).toHaveText('Đã lưu')
  await page.locator('[data-trial-back]').click()
  await expect(rows(page).first()).toHaveText('Sửa lần ba')
  expect(asked).toHaveLength(4)
})

test('a screen that only reads draws its own answer', async ({ page }) => {
  await open(page, '/trial/overview')
  await expect(page.locator('[data-trial-total]')).toHaveText('45 dòng')
})

test('Help opens from the drawn frame and follows the page a soft navigation brings', async ({ page }) => {
  await open(page, '/trial')
  const help = page.locator('button[name="screen-help"]')
  const guideOf = page.locator('dialog[open] [data-trial-guide]')

  await help.click()
  await expect(guideOf).toHaveText('Hướng dẫn: Danh sách')
  await page.locator('[data-ui="help-close"]:visible').click()
  await expect(guideOf).toHaveCount(0)

  await page.getByRole('link', { name: 'Giới thiệu' }).click()
  await expect(page.locator('[data-trial-about]')).toBeVisible()
  await help.click()
  await expect(guideOf).toHaveText('Hướng dẫn: Giới thiệu')
  await page.keyboard.press('Escape')
  await expect(guideOf).toHaveCount(0)
})

test('the account box names the person and signs out after a soft navigation', async ({ page, ui }) => {
  // The sign-in page is FaifoSuite's and asks for the logo the `backend` module serves; the trial leaves it out.
  ui.allow(/\/_ket\/asset\/backend\/brand\//, 'the trial does not compose the backend module')
  await page.request.post('/login', { form: { login: 'person', password: 'isolated-test-only' } })
  await open(page, '/trial')
  await page.getByRole('link', { name: 'Giới thiệu' }).click()
  await expect(page.locator('[data-trial-about]')).toBeVisible()

  await page.locator('[data-trial-account] summary').click()
  await expect(page.locator('[data-trial-account-company]')).toHaveText('Công ty A')
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page).toHaveURL(/\/login/)
  await open(page, '/trial')
  await expect(page.locator('[data-trial-account]')).toHaveCount(0)
})

test('a change of company in one tab makes the other read again', async ({ page, context }) => {
  await open(page, '/trial')
  const other = await context.newPage()
  await open(other, '/trial/overview')
  await expect(other.locator('[data-trial-company]')).toHaveText('Công ty A')

  await page.locator('[data-trial-switch]').click()
  await expect(other.locator('[data-trial-company]')).toHaveText('Công ty B')
  expect((await context.cookies()).map((cookie) => cookie.name)).toContain('faifosuite_context')
  await other.close()
})

test('the frame carries no component of the design system', async ({ page }) => {
  await open(page, '/trial')
  await expect(rows(page)).toHaveCount(10)
  // Only the hooks the Help runtime looks for, on a dialog the trial draws itself.
  await expect(
    page.locator('[data-ui]:not([data-ui="help-drawer"]):not([data-ui="help-close"])'),
  ).toHaveCount(0)
})
