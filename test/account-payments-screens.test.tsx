import { withoutGlobalSearchDialog } from './helpers/shell.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { paymentFormScreen } from '../packages/faifosuite/src/modules/account_backend/screens/payment-form.tsx'

const messages: Record<string, string> = {
  'account_backend.form.section.payment': 'Khoản thu chi',
  'account_backend.form.section.settlement': 'Công nợ được cấn trừ',
  'account_backend.action.cancel': 'Huỷ',
  'account_backend.action.registerPayment': 'Ghi nhận thanh toán',
  'account_backend.payment.create.title': 'Ghi nhận thanh toán',
}

const translate = ((key: string) => messages[key] ?? key) as Translator
translate.locale = 'vi'
translate.has = (key) => key in messages
translate.resolves = translate.has

test('payment FormPage preserves all fields, rejected relation bundles and stable identity', () => {
  const html = renderToString(
    paymentFormScreen(translate, {
      frame: {},
      action: '/admin/accounting/payments/new?lang=vi',
      cancelHref: '/admin/accounting/payments?lang=vi&state=paid',
      paymentId: 'payment-retry-token',
      errors: ['Tài khoản không phù hợp'],
      fields: [
        { name: 'name', label: 'Tên', value: 'PAY/RETRY' },
        { name: 'paymentType', label: 'Loại thanh toán', value: 'outbound' },
        { name: 'partnerType', label: 'Loại đối tác', value: 'supplier' },
        {
          name: 'partnerId',
          label: 'Đối tác',
          control: (
            <div data-island="backend.relation-select" data-value="supplier-retry">
              <input name="partnerId" value="supplier-retry" />
            </div>
          ),
        },
        { name: 'journalId', label: 'Sổ nhật ký', value: 'bank' },
        {
          name: 'destinationAccountId',
          label: 'Tài khoản đối ứng',
          error: 'Tài khoản không phù hợp',
          control: (
            <div data-island="backend.relation-select" data-value="missing-account">
              <input name="destinationAccountId" value="missing-account" />
            </div>
          ),
        },
        { name: 'amount', label: 'Số tiền', value: '125000' },
        { name: 'date', label: 'Ngày', value: '2026-08-27' },
        { name: 'memo', label: 'Ghi chú', value: 'Giá trị nhập dở' },
        { name: 'paymentReference', label: 'Tham chiếu', value: 'REF-1' },
        { name: 'reconcileLineId', label: 'Khoản mở', value: 'line-1' },
      ],
    }),
  )

  assert.match(html, /data-ui="form-page"(?: class="[^"]*")? data-scope="account-payment-form-page"/)
  assert.deepEqual(
    [...html.matchAll(/data-ui="section-title"(?: class="[^"]*")?>(?:<!--.*?-->)?([^<]*)</g)].map(
      (match) => match[1],
    ),
    ['Khoản thu chi', 'Công nợ được cấn trừ'],
  )
  assert.match(html, /id="payment-register-form"/)
  assert.match(html, /type="hidden" name="action" value="register"/)
  assert.match(html, /type="hidden" name="id" value="payment-retry-token"/)
  for (const name of [
    'name',
    'paymentType',
    'partnerType',
    'partnerId',
    'journalId',
    'destinationAccountId',
    'amount',
    'date',
    'memo',
    'paymentReference',
    'reconcileLineId',
  ])
    assert.match(html, new RegExp(`name="${name}"`), name)
  assert.equal((html.match(/data-island="backend\.relation-select"/g) ?? []).length, 2)
  assert.match(html, /data-value="supplier-retry"/)
  assert.match(html, /data-value="missing-account"/)
  assert.match(html, /href="\/admin\/accounting\/payments\?lang=vi&amp;state=paid"/)
  assert.doesNotMatch(
    withoutGlobalSearchDialog(html),
    /data-ui="list-page"|data-ui="modal-layer"|mail\.chatter/,
  )
})
