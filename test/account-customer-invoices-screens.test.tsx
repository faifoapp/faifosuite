import { withoutGlobalSearchDialog } from './helpers/shell.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { customerInvoiceFormScreen } from '../packages/faifosuite/src/modules/account_backend/screens/customer-invoice-form.tsx'

const messages: Record<string, string> = {
  'account_backend.form.section.accounts': 'Tài khoản hạch toán',
  'account_backend.form.section.document': 'Chứng từ',
  'account_backend.form.section.line': 'Dòng hàng hoá, dịch vụ',
  'account_backend.action.cancel': 'Huỷ',
  'account_backend.action.create': 'Tạo',
  'account_backend.customerInvoice.create.title': 'Tạo hoá đơn khách hàng',
}

const translate = ((key: string) => messages[key] ?? key) as Translator
translate.locale = 'vi'
translate.has = (key) => key in messages
translate.resolves = translate.has

test('customer invoice FormPage keeps every document field, relations, errors and retry identity', () => {
  const names = [
    'journalId',
    'moveType',
    'partnerId',
    'invoiceDate',
    'paymentTermId',
    'ref',
    'description',
    'productId',
    'productUomId',
    'quantity',
    'priceUnit',
    'discount',
    'lineAccountId',
    'counterpartAccountId',
    'taxId',
    'secondTaxId',
    'taxAccountId',
  ]
  const relations = new Set(['partnerId', 'lineAccountId', 'counterpartAccountId', 'taxAccountId'])
  const html = renderToString(
    customerInvoiceFormScreen(translate, {
      frame: {},
      action:
        '/admin/accounting/customer-invoices/new?lang=vi&returnTo=%2Fadmin%2Faccounting%2Fcustomer-invoices%3Flang%3Dvi',
      cancelHref: '/admin/accounting/customer-invoices?lang=vi',
      idempotencyKey: 'invoice-request-1',
      errors: ['Tài khoản doanh thu không tồn tại'],
      fields: names.map((name) =>
        relations.has(name)
          ? {
              name,
              label: name,
              error: name === 'lineAccountId' ? 'Tài khoản doanh thu không tồn tại' : null,
              control: (
                <div data-island="backend.relation-select" data-name={name} data-selected={`${name}-value`} />
              ),
            }
          : { name, label: name, value: `${name}-value` },
      ),
    }),
  )

  assert.match(html, /data-ui="form-page"(?: class="[^"]*")? data-scope="account-customer-invoice-form-page"/)
  assert.match(html, /id="customer-invoice-create-form"/)
  assert.match(html, /type="hidden" name="id" value="invoice-request-1"/)
  for (const name of names) assert.match(html, new RegExp(`(?:name|data-name)="${name}"`), `missing ${name}`)
  assert.equal((html.match(/data-island="backend\.relation-select"/g) ?? []).length, 4)
  assert.match(html, /data-ui="form-errors"(?: class="[^"]*")? role="alert"/)
  assert.deepEqual(
    [...html.matchAll(/data-ui="section-title"(?: class="[^"]*")?>(?:<!--.*?-->)?([^<]*)</g)].map(
      (match) => match[1],
    ),
    ['Chứng từ', 'Dòng hàng hoá, dịch vụ', 'Tài khoản hạch toán'],
  )
  assert.match(html, /form="customer-invoice-create-form"[\s\S]*?Tạo/)
  assert.match(html, /href="\/admin\/accounting\/customer-invoices\?lang=vi"/)
  assert.doesNotMatch(
    withoutGlobalSearchDialog(html),
    /data-ui="list-page"|data-ui="modal-layer"|mail\.chatter/,
  )
})
