// The titles of the Sales pages. The client draws a page's title at the click, before any answer brings the
// module's messages, so these few ship with the pages.

/** The titles `index.ts` adds to the module's messages. */
export const moduleTitles = {
  vi: {
    'dashboard.title': 'Tổng quan bán hàng',
    'customers.title': 'Khách hàng',
    'customers.new': 'Khách hàng mới',
    'report.analysis': 'Phân tích bán hàng',
    'analysis.title': 'Phân tích bán hàng',
    'configuration.title': 'Cấu hình bán hàng',
    'paymentMethod.title': 'Phương thức thanh toán',
    'policy.title': 'Chính sách xuất hoá đơn',
    'tag.title': 'Thẻ bán hàng',
    'team.title': 'Đội bán hàng',
    'quotation.create.title': 'Tạo báo giá',
  },
  en: {
    'dashboard.title': 'Sales Overview',
    'customers.title': 'Customers',
    'customers.new': 'New customer',
    'report.analysis': 'Sales analysis',
    'analysis.title': 'Sales analysis',
    'configuration.title': 'Sales configuration',
    'paymentMethod.title': 'Payment methods',
    'policy.title': 'Invoicing policies',
    'tag.title': 'Sales tags',
    'team.title': 'Sales teams',
    'quotation.create.title': 'Create quotation',
  },
}

/** What each collection command is called, on its button and as the title of its page. */
export const collectionActionTitles = {
  undoMatch: ['Gỡ đối soát chuyển khoản', 'Reverse bank collection match'],
  closeBank: ['Chốt theo tiền thực nhận', 'Close at actual received amount'],
  qr: ['Tạo QR thanh toán', 'Create payment QR'],
  freight: ['Trả cước tiền mặt', 'Pay freight in cash'],
  partial: ['Giao một phần và hoàn chênh lệch', 'Partial delivery and advance refund'],
  bindPos: ['Dùng quỹ chung cho POS', 'Share branch fund with POS'],
  cashMove: ['Thu / chi quỹ trong ca', 'Shift cash movement'],
  codPolicy: ['Cách thu COD mặc định', 'Default COD collection mode'],
  carrierModes: ['Cách thu hãng vận chuyển hỗ trợ', 'Supported carrier collection modes'],
  collect: ['Thu tiền', 'Collect payment'],
  handin: ['Lập phiếu nộp', 'Submit cash hand-in'],
  match: ['Đối soát chuyển khoản', 'Match bank transfer'],
  configure: ['Cấu hình quỹ chi nhánh', 'Configure branch fund'],
  transfer: ['Nộp tiền vào ngân hàng', 'Deposit cash at bank'],
  confirmTransfer: ['Xác nhận ngân hàng báo Có', 'Match bank deposit'],
  count: ['Kiểm quỹ', 'Count cash'],
  approveCount: ['Ghi nhận chênh lệch quỹ', 'Post cash difference'],
  approve: ['Xác nhận nhận tiền', 'Confirm cash received'],
  rejectHandin: ['Từ chối phiếu nộp', 'Reject cash hand-in'],
  reverse: ['Đảo phiếu nộp', 'Reverse cash hand-in'],
  withdraw: ['Rút khai báo chuyển khoản', 'Withdraw transfer declaration'],
  reject: ['Từ chối khai báo', 'Reject declaration'],
  cod: ['Đổi cách thu COD', 'Change COD collection'],
  uploadProof: ['Đính kèm chứng từ', 'Attach payment proof'],
} as const
export type CollectionPage = keyof typeof collectionActionTitles

const collectionTitlesIn = (lang: 0 | 1) =>
  Object.fromEntries(
    Object.entries(collectionActionTitles).map(([action, title]) => [`collection.${action}`, title[lang]]),
  ) as Record<`collection.${CollectionPage}`, string>

/** Every title a frame draws. Those above the module's own are declared by their screen groups, from these words. */
export const pageTitles = {
  vi: {
    'collection.title': 'Thu tiền và đối soát',
    'catalogue.title': 'Danh mục',
    'orderPayments.reconcileTitle': 'Đối soát thanh toán',
    'orderPayments.reconcile': 'Đối soát',
    'orderPayments.reject': 'Từ chối',
    ...collectionTitlesIn(0),
    ...moduleTitles.vi,
  },
  en: {
    'collection.title': 'Collections and reconciliation',
    'catalogue.title': 'Catalogue',
    'orderPayments.reconcileTitle': 'Payment reconciliation',
    'orderPayments.reconcile': 'Reconcile',
    'orderPayments.reject': 'Reject',
    ...collectionTitlesIn(1),
    ...moduleTitles.en,
  },
}
