import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { moveDetailScreen } from '../packages/faifosuite/src/modules/account_backend/screens/move-detail.tsx'

const messages: Record<string, string> = {
  'account_backend.action.addLine': 'Thêm dòng',
  'account_backend.action.cancel': 'Huỷ',
  'account_backend.action.post': 'Ghi sổ',
  'account_backend.action.reverse': 'Đảo bút toán',
  'account_backend.document.back': 'Về danh sách',
  'account_backend.empty': 'Chưa có dòng',
  'account_backend.emptyHint': 'Thêm dòng đầu tiên.',
  'account_backend.field.accountId': 'Tài khoản',
  'account_backend.field.amountTotal': 'Tổng tiền',
  'account_backend.field.credit': 'Có',
  'account_backend.field.debit': 'Nợ',
  'account_backend.field.moveType': 'Loại',
  'account_backend.field.name': 'Diễn giải',
  'account_backend.field.partnerId': 'Đối tác',
  'account_backend.field.residual': 'Còn lại',
  'account_backend.lines.add': 'Thêm dòng bút toán',
  'account_backend.lines.title': 'Dòng bút toán',
  'account_backend.move.actions': 'Thao tác chứng từ',
  'account_backend.move.collaboration': 'Trao đổi',
  'account_backend.move.refused': 'Không thể thực hiện',
  'account_backend.moveState.draft': 'Nháp',
  'account_backend.moveState.posted': 'Đã ghi sổ',
  'account_backend.moveType.entry': 'Bút toán',
  'account_backend.moveType.out_invoice': 'Hoá đơn khách hàng',
  'account_backend.paymentState.paid': 'Đã thanh toán',
}

const translate = ((key: string) => messages[key] ?? key) as Translator
translate.locale = 'vi'
translate.has = (key) => key in messages
translate.resolves = translate.has

test('draft move RecordPage keeps record facts, versioned actions, grid save revision, errors and collaboration rail', () => {
  const html = renderToString(
    moveDetailScreen(translate, {
      move: {
        id: 'entry-1',
        name: 'entry-1',
        ref: 'Điều chỉnh cuối kỳ',
        moveType: 'entry',
        state: 'draft',
        paymentState: 'paid',
        currency: 'VND',
        amountTotal: '5000000',
        revision: 3,
      },
      lines: [
        {
          id: 'line-debit',
          name: 'Nợ ngân hàng',
          accountId: 'bank',
          debit: '5000000',
          credit: '0',
          amountResidual: '0',
        },
        {
          id: 'line-credit',
          name: 'Có doanh thu',
          accountId: 'revenue',
          debit: '0',
          credit: '5000000',
          amountResidual: '0',
        },
      ],
      frame: {},
      canPost: true,
      canCancel: true,
      canReverse: true,
      accountOptions: [
        { value: 'bank', label: '112 · Tiền gửi' },
        { value: 'revenue', label: '511 · Doanh thu' },
      ],
      action: '/admin/accounting/entries/entry-1?lang=vi',
      collaboration: (
        <>
          <div data-island="mail.chatter" />
          <div data-island="activity.record" />
        </>
      ),
      printActions: (
        <a href="/admin/accounting/entries/entry-1/print" data-print="move">
          In chứng từ
        </a>
      ),
      linesGrid: <div data-ui="faifo-grid-island" />,
      lineId: 'line-retry-1',
      reversalId: 'reversal-unused',
      rejected: {
        messages: ['Mỗi dòng chỉ được ghi một bên'],
        fields: { debit: 'Mỗi dòng chỉ được ghi một bên' },
        values: {
          action: 'save-lines',
          expectedRevision: '3',
          lineId: 'line-retry-1',
          name: 'Giá trị nhập dở',
          accountId: 'missing-account',
          partnerId: 'partner-1',
          debit: '10',
          credit: '10',
        },
      },
    }),
  )

  assert.match(
    html,
    /data-ui="record-page"(?: class="[^"]*")? data-scope="account-document-record-page" data-has-aside="true"/,
  )
  assert.match(html, /data-ui="record-page-aside"[\s\S]*?mail\.chatter[\s\S]*?activity\.record/)
  assert.match(html, /Điều chỉnh cuối kỳ/)
  assert.match(html, /Tổng tiền:[\s\S]*?5\.000\.000/)
  assert.match(html, /name="action" value="post"[\s\S]*?name="expectedRevision" value="3"/)
  // Cancelling is asked about first, so the page itself holds a link and not the command.
  assert.match(html, /href="[^"]*[?&](?:amp;)?dialog=cancel"/)
  assert.doesNotMatch(html, /name="action" value="cancel"/)
  assert.match(html, /data-print="move"[\s\S]*?In chứng từ/)
  assert.match(html, /112 · Tiền gửi/)
  assert.match(html, /id="account-document-lines"/)
  assert.match(html, /name="action" value="save-lines"/)
  assert.match(html, /data-ui="faifo-grid-island"/)
  assert.match(html, /data-ui="form-errors"(?: class="[^"]*")? role="alert"/)
  assert.doesNotMatch(html, /account_backend\.paymentState|data-ui="record-workspace"|data-ui="record-aside"/)
})

test('posted invoice RecordPage keeps payment lifecycle, stable reversal and hides draft line editing', () => {
  const screen = (dialog: 'cancel' | 'reverse' | null) =>
    renderToString(
      moveDetailScreen(translate, {
        dialog,
        partnerName: 'Công ty An Phát',
        move: {
          id: 'invoice-1',
          name: 'SAL/2026/00001',
          partnerId: 'customer',
          moveType: 'out_invoice',
          state: 'posted',
          paymentState: 'paid',
          currency: 'VND',
          amountTotal: '100000',
          revision: 1,
        },
        lines: [],
        frame: {},
        canPost: true,
        canCancel: true,
        canReverse: true,
        accountOptions: [],
        action: '/admin/accounting/customer-invoices/invoice-1?lang=vi',
        returnHref: '/admin/accounting/payments?lang=vi&preset=paid',
        collaboration: <div data-island="mail.chatter" />,
        lineId: 'line-unused',
        reversalId: 'reversal-retry-1',
      }),
    )

  const html = screen(null)
  assert.match(html, /SAL\/2026\/00001/)
  assert.match(html, /Đã ghi sổ/)
  assert.match(html, /Đã thanh toán/)
  // The shell names where the reader is; the page only offers the way back.
  assert.doesNotMatch(html, /data-ui="page-context"|data-ui="breadcrumbs"/)
  assert.match(
    html,
    /href="\/admin\/accounting\/payments\?lang=vi&amp;preset=paid"[^>]*>(?:(?!<\/a>)[\s\S])*Về danh sách/,
  )
  assert.match(html, /Công ty An Phát/)
  assert.match(html, /href="\/admin\/accounting\/customer-invoices\/invoice-1\?lang=vi&amp;dialog=reverse"/)
  assert.doesNotMatch(html, /name="action" value="reverse"/)
  const asked = screen('reverse')
  assert.match(asked, /id="account-move-confirm"/)
  assert.match(asked, /name="action" value="reverse"/)
  assert.match(asked, /name="reversalId" value="reversal-retry-1"/)
  // A posted document has no cancel, so an address asking for one opens nothing.
  assert.doesNotMatch(screen('cancel'), /id="account-move-confirm"/)
  assert.doesNotMatch(html, /id="account-document-lines"|name="action" value="post"/)
  assert.doesNotMatch(html, /data-ui="record-workspace"/)
  // The vendor bills guide is for vendor bills only.
  assert.doesNotMatch(html, /account-vendor-bill-help/)
})

test('a document line shows the catalogue product beside the name the document states', () => {
  const screen = (productNames?: Record<string, string>) =>
    renderToString(
      moveDetailScreen(translate, {
        move: {
          id: 'bill',
          name: 'BILL/1',
          moveType: 'in_refund',
          state: 'posted',
          currency: 'VND',
          amountTotal: '1',
        },
        lines: [
          {
            id: 'goods',
            name: 'Áo khoác LINEN (màu be)',
            productId: 'jacket',
            accountId: 'stock',
            debit: '1',
          },
          { id: 'payable', name: 'BILL/1', productId: null, accountId: 'payable', credit: '1' },
        ],
        productNames,
        frame: {},
        accountOptions: [],
        action: '/admin/accounting/vendor-bills/bill',
        collaboration: '',
        lineId: 'line',
        reversalId: 'reversal',
      }),
    )
  const html = screen({ jacket: 'Áo khoác linen nội bộ' })
  assert.match(html, /Áo khoác LINEN \(màu be\)/)
  assert.match(html, /Áo khoác linen nội bộ/)
  assert.match(html, /data-col="product"/)
  // Without the right to read products there is no column rather than an id.
  assert.doesNotMatch(screen(), /data-col="product"|>jacket</)
})
