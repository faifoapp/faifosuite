import { DESKTOP, expect, settled, signIn, test } from './support.js'

// Payment methods (T-43): four fixed methods, each bound by accounting to a cash or bank journal.
// A seller sees only which are ready; the journal and account are accounting's, and only accounting edits.

test.use({ viewport: DESKTOP, locale: 'vi-VN' })

test('accounting sees the journal and account of each method and binds COD', async ({ page }) => {
  await signIn(page, 'role-accountant', '/admin/accounting/payment-methods')
  await settled(page)
  await expect(page.getByRole('heading', { name: 'Phương thức thanh toán', level: 1 })).toBeVisible()
  const table = page.getByRole('table')
  for (const name of ['Tiền mặt', 'Chuyển khoản', 'COD', 'Thẻ'])
    await expect(table.getByText(name, { exact: true })).toBeVisible()
  await expect(table.getByText('Ngân hàng Vietcombank (VCB)')).toBeVisible()
  await expect(table.getByText('1121 · Tiền gửi ngân hàng VCB')).toBeVisible()

  // COD, not the card: the deposit specs rely on the card staying unset.
  await table.getByText('COD', { exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Cấu hình: COD' })
  await expect(dialog).toBeVisible()
  // Saving without a journal names the field.
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(dialog.getByText('Trường này là bắt buộc.').first()).toBeVisible()
  // The account is the journal's: read beside the choice, never typed, and changed on the journal.
  await expect(dialog.getByText('Chọn sổ trước để biết tài khoản.')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'Đổi ở sổ nhật ký' })).toHaveCount(0)
  await dialog.getByLabel('Sổ nhật ký').selectOption({ label: 'Ngân hàng Vietcombank (VCB)' })
  await expect(dialog.getByText('1121 · Tiền gửi ngân hàng VCB')).toBeVisible()
  await expect(dialog.getByRole('textbox')).toHaveCount(0)
  // The accountant cannot save a journal, so no way to change one is offered.
  await expect(dialog.getByRole('link', { name: 'Đổi ở sổ nhật ký' })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('dialog', { name: 'Cấu hình: COD' })).toHaveCount(0)
  await expect(table.getByRole('row', { name: /COD/u }).getByText('Đã cấu hình')).toBeVisible()
})

test('a seller sees which methods are ready and nothing of the journals', async ({ page }) => {
  await signIn(page, 'role-sales-representative', '/admin/accounting/payment-methods')
  await settled(page)
  await expect(page.getByText('Chỉ kế toán sửa')).toBeVisible()
  const table = page.getByRole('table')
  await expect(table.getByText('Chuyển khoản', { exact: true })).toBeVisible()
  await expect(table.getByText('Ngân hàng Vietcombank (VCB)')).toHaveCount(0)
  await expect(table.getByText('1121 · Tiền gửi ngân hàng VCB')).toHaveCount(0)
})

test('whoever may save a journal gets the way to the chosen one', async ({ page }) => {
  await signIn(page, 'admin', '/admin/accounting/payment-methods')
  await settled(page)
  await page.getByRole('table').getByText('Tiền mặt', { exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Cấu hình: Tiền mặt' })
  await dialog.getByLabel('Sổ nhật ký').selectOption({ label: 'Ngân hàng Vietcombank (VCB)' })
  await expect(dialog.getByRole('link', { name: 'Đổi ở sổ nhật ký' })).toHaveAttribute(
    'href',
    /\/admin\/accounting\/journals\?.*record=account\.journal/u,
  )
})
