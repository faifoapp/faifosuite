import { defineModule } from '@faifoapp/ketjs'
import { accountingIslands } from './islands.ts'
import { MESSAGES } from './messages.ts'
import { routes as overviewRoutes } from './screens/overview/routes.ts'
import { routes as accountsRoutes } from './screens/accounts/routes.ts'
import { routes as journalsRoutes } from './screens/journals/routes.ts'
import { routes as taxesRoutes } from './screens/taxes/routes.ts'
import { routes as taxChangesRoutes } from './screens/tax-changes/routes.ts'
import { routes as paymentTermsRoutes } from './screens/payment-terms/routes.ts'
import { routes as defaultsRoutes } from './screens/defaults/routes.ts'
import { routes as entriesRoutes } from './screens/entries/routes.ts'
import { routes as customerInvoicesRoutes } from './screens/customer-invoices/routes.ts'
import { routes as vendorBillsRoutes } from './screens/vendor-bills/routes.ts'
import { customerInvoiceList } from './screens/customer-invoices/list.ts'
import { documentReadRoutes } from './screens/document-list/routes.ts'
import { paymentList } from './screens/payments/list.ts'
import { vendorBillList } from './screens/vendor-bills/list.ts'
import { routes as paymentsRoutes } from './screens/payments/routes.ts'
import { routes as auditLogRoutes } from './screens/audit-log/routes.ts'
import { routes as nettingsRoutes } from './screens/nettings/routes.ts'
import { routes as trialBalanceRoutes } from './screens/trial-balance/routes.ts'
import { routes as generalLedgerRoutes } from './screens/general-ledger/routes.ts'
import { routes as partnerStatementRoutes } from './screens/partner-statement/routes.ts'
import { routes as followUpsRoutes } from './screens/follow-ups/routes.ts'
import { routes as openingBalancesRoutes } from './screens/opening-balances/routes.ts'
import { routes as periodClosesRoutes } from './screens/period-closes/routes.ts'
import { routes as accountingBooksRoutes } from './screens/accounting-books/routes.ts'
import { searchFilterFunctions } from './search-functions.ts'
import { clientPageBehaviors } from '../../ui/client-bundles.ts'
import { clients } from './clients.ts'

export default defineModule({
  name: 'account_backend',
  // 0.4.0: accounting screens exchange civil dates with the ledger and keep
  // visible control totals in exact decimal text.
  // 0.3.0: a refused form says which rule it broke and keeps what was typed;
  // pickers only offer values the ledger accepts; dashboard cards count the lists
  // they open; payment-term milestones are visible and editable.
  // 0.4.1: the audit log has a screen behind the gear.
  version: '0.4.1',
  depends: ['account', 'backend'],
  functions: searchFilterFunctions,
  assets: new URL('./client/', import.meta.url),
  islands: accountingIslands,
  behaviors: {
    ...clientPageBehaviors(clients.pages),
  },
  fills: {
    'backend:runtime': Object.keys(accountingIslands)
      .map((name) => `{% island "${name}" %}`)
      .join(''),
  },
  joints: {
    'follow-up.payment': {
      props: { resModel: 'text', resId: 'id', lang: 'text', may: 'json?' },
      multiple: true,
    },
    'move.collaboration': {
      props: { resModel: 'text', resId: 'id', lang: 'text' },
      multiple: true,
    },
  },
  title: 'Kế toán trong quản trị',
  summary: 'Giao diện sổ cái, hoá đơn, thanh toán và báo cáo.',
  category: 'Tài chính',
  menus: {
    'accounting.followUps': {
      parent: 'accounting.documents',
      label: 'follow.title',
      path: '/admin/accounting/follow-ups',
      needs: 'account.customerFollowUps',
      sequence: 35,
    },
    accounting: { label: 'menu.app', icon: 'banknote', sequence: 26 },
    'accounting.dashboard': {
      parent: 'accounting',
      label: 'menu.dashboard',
      path: '/admin/accounting',
      // The overview reads ledger analytics, so a reader of documents alone opens the first document list.
      needs: 'account.performance',
      requires: ['company.listCompanies'],
      sequence: 1,
    },
    'accounting.customerInvoices': {
      parent: 'accounting.documents',
      label: 'menu.customerInvoices',
      path: '/admin/accounting/customer-invoices',
      needs: 'account.listMoves',
      sequence: 1010,
    },
    'accounting.vendorBills': {
      parent: 'accounting.documents',
      label: 'menu.vendorBills',
      path: '/admin/accounting/vendor-bills',
      needs: 'account.listMoves',
      sequence: 2010,
    },
    'accounting.entries': {
      parent: 'accounting.documents',
      label: 'menu.entries',
      path: '/admin/accounting/entries',
      needs: 'account.listMoves',
      sequence: 3010,
    },
    'accounting.nettings': {
      parent: 'accounting.documents',
      label: 'menu.nettings',
      path: '/admin/accounting/nettings',
      needs: 'account.postNetting',
      requires: ['company.listCompanies'],
      sequence: 3015,
    },
    'accounting.payments': {
      parent: 'accounting.treasury',
      label: 'menu.payments',
      path: '/admin/accounting/payments',
      needs: 'account.listPayments',
      sequence: 3020,
    },
    'accounting.trialBalance': {
      parent: 'accounting.ledger',
      label: 'menu.trialBalance',
      path: '/admin/accounting/trial-balance',
      needs: 'account.trialBalance',
      requires: ['company.listCompanies'],
      sequence: 4010,
    },
    'accounting.generalLedger': {
      parent: 'accounting.ledger',
      label: 'menu.generalLedger',
      path: '/admin/accounting/general-ledger',
      needs: 'account.generalLedger',
      requires: ['company.listCompanies'],
      sequence: 4020,
    },
    'accounting.partnerStatement': {
      parent: 'accounting.ledger',
      label: 'menu.partnerStatement',
      path: '/admin/accounting/partner-statement',
      needs: 'account.partnerStatement',
      requires: ['company.listCompanies'],
      sequence: 4030,
    },
    'accounting.books': {
      parent: 'accounting.ledger',
      label: 'menu.books',
      path: '/admin/accounting/books',
      needs: 'account.accountingBook',
      requires: ['company.listCompanies'],
      sequence: 4040,
    },
    'accounting.periodCloses': {
      parent: 'accounting.ledger',
      label: 'menu.periodCloses',
      path: '/admin/accounting/period-closes',
      needs: 'account.listClosePeriods',
      sequence: 3030,
    },
    'accounting.openingBalances': {
      parent: 'accounting.ledger',
      label: 'menu.openingBalances',
      path: '/admin/accounting/opening-balances',
      needs: 'account.listOpeningBatches',
      sequence: 5,
    },
    // The sidebar follows the accountant's day (mock A11): the overview, then documents, money,
    // books and periods. Vietnam's modules add e-invoices, assets, and reports and tax.
    'accounting.documents': {
      parent: 'accounting',
      label: 'menu.group.documents',
      icon: 'receipt-text',
      sequence: 200,
    },
    'accounting.treasury': {
      parent: 'accounting',
      label: 'menu.group.treasury',
      icon: 'wallet',
      sequence: 400,
    },
    'accounting.ledger': {
      parent: 'accounting',
      label: 'menu.group.ledger',
      icon: 'clipboard-list',
      sequence: 500,
    },
    // Configuration is behind the gear: set up once, then rarely opened.
    'admin.accounting': { parent: 'admin', label: 'menu.app', icon: 'banknote', sequence: 26 },
    'accounting.accounts': {
      parent: 'admin.accounting',
      label: 'menu.accounts',
      path: '/admin/accounting/accounts',
      needs: 'account.listAccounts',
      sequence: 10,
    },
    'accounting.journals': {
      parent: 'admin.accounting',
      label: 'menu.journals',
      path: '/admin/accounting/journals',
      needs: 'account.listJournals',
      sequence: 20,
    },
    'accounting.taxes': {
      parent: 'admin.accounting',
      label: 'menu.taxes',
      path: '/admin/accounting/taxes',
      needs: 'account.listTaxes',
      requires: ['company.listCompanies'],
      sequence: 30,
    },
    'accounting.taxChanges': {
      parent: 'admin.accounting',
      label: 'menu.taxChanges',
      path: '/admin/accounting/tax-changes',
      needs: 'account.previewTaxChange',
      requires: ['account.listTaxes', 'account.listProductTaxEndings'],
      sequence: 35,
    },
    'accounting.terms': {
      parent: 'admin.accounting',
      label: 'menu.paymentTerms',
      path: '/admin/accounting/terms',
      needs: 'account.listPaymentTerms',
      sequence: 40,
    },
    'accounting.defaults': {
      parent: 'admin.accounting',
      label: 'menu.defaults',
      path: '/admin/accounting/defaults',
      needs: 'account.getDefaults',
      requires: ['product.listCategories'],
      sequence: 50,
    },
    // Control rather than setup, so it closes the gear's list.
    'accounting.auditLog': {
      parent: 'admin.accounting',
      label: 'menu.auditLog',
      path: '/admin/accounting/audit-log',
      needs: 'account.listAuditEvents',
      sequence: 95,
    },
  },
  routes: {
    ...followUpsRoutes,
    ...documentReadRoutes(customerInvoiceList),
    ...documentReadRoutes(vendorBillList),
    ...documentReadRoutes(paymentList),
    '/admin/accounting': overviewRoutes['/admin/accounting'],
    '/admin/accounting/accounts': accountsRoutes['/admin/accounting/accounts'],
    '/admin/accounting/accounts/new': accountsRoutes['/admin/accounting/accounts/new'],
    '/admin/accounting/accounts/read': accountsRoutes['/admin/accounting/accounts/read'],
    '/admin/accounting/accounts/{id}/context': accountsRoutes['/admin/accounting/accounts/{id}/context'],
    '/admin/accounting/journals': journalsRoutes['/admin/accounting/journals'],
    '/admin/accounting/journals/new': journalsRoutes['/admin/accounting/journals/new'],
    '/admin/accounting/journals/read': journalsRoutes['/admin/accounting/journals/read'],
    '/admin/accounting/journals/{id}/context': journalsRoutes['/admin/accounting/journals/{id}/context'],
    '/admin/accounting/tax-changes': taxChangesRoutes['/admin/accounting/tax-changes'],
    '/admin/accounting/taxes': taxesRoutes['/admin/accounting/taxes'],
    '/admin/accounting/taxes/new': taxesRoutes['/admin/accounting/taxes/new'],
    '/admin/accounting/taxes/read': taxesRoutes['/admin/accounting/taxes/read'],
    '/admin/accounting/taxes/{id}/context': taxesRoutes['/admin/accounting/taxes/{id}/context'],
    '/admin/accounting/terms': paymentTermsRoutes['/admin/accounting/terms'],
    '/admin/accounting/terms/read': paymentTermsRoutes['/admin/accounting/terms/read'],
    '/admin/accounting/terms/{id}/context': paymentTermsRoutes['/admin/accounting/terms/{id}/context'],
    '/admin/accounting/defaults': defaultsRoutes['/admin/accounting/defaults'],
    '/admin/accounting/entries': entriesRoutes['/admin/accounting/entries'],
    '/admin/accounting/entries/read': entriesRoutes['/admin/accounting/entries/read'],
    '/admin/accounting/entries/{id}/context': entriesRoutes['/admin/accounting/entries/{id}/context'],
    '/admin/accounting/customer-invoices': customerInvoicesRoutes['/admin/accounting/customer-invoices'],
    '/admin/accounting/customer-invoices/new':
      customerInvoicesRoutes['/admin/accounting/customer-invoices/new'],
    '/admin/accounting/vendor-bills': vendorBillsRoutes['/admin/accounting/vendor-bills'],
    '/admin/accounting/vendor-bills/new': vendorBillsRoutes['/admin/accounting/vendor-bills/new'],
    '/admin/accounting/entries/{id}': entriesRoutes['/admin/accounting/entries/{id}'],
    '/admin/accounting/customer-invoices/{id}':
      customerInvoicesRoutes['/admin/accounting/customer-invoices/{id}'],
    '/admin/accounting/vendor-bills/{id}': vendorBillsRoutes['/admin/accounting/vendor-bills/{id}'],
    '/admin/accounting/payments': paymentsRoutes['/admin/accounting/payments'],
    '/admin/accounting/payments/new': paymentsRoutes['/admin/accounting/payments/new'],
    '/admin/accounting/audit-log': auditLogRoutes['/admin/accounting/audit-log'],
    '/admin/accounting/audit-log/read': auditLogRoutes['/admin/accounting/audit-log/read'],
    '/admin/accounting/audit-log/{id}/context': auditLogRoutes['/admin/accounting/audit-log/{id}/context'],
    '/admin/accounting/nettings': nettingsRoutes['/admin/accounting/nettings'],
    '/admin/accounting/trial-balance': trialBalanceRoutes['/admin/accounting/trial-balance'],
    '/admin/accounting/general-ledger': generalLedgerRoutes['/admin/accounting/general-ledger'],
    '/admin/accounting/general-ledger/read': generalLedgerRoutes['/admin/accounting/general-ledger/read'],
    '/admin/accounting/partner-statement': partnerStatementRoutes['/admin/accounting/partner-statement'],
    '/admin/accounting/partner-statement/read':
      partnerStatementRoutes['/admin/accounting/partner-statement/read'],
    '/admin/accounting/opening-balances': openingBalancesRoutes['/admin/accounting/opening-balances'],
    '/admin/accounting/opening-balances/read':
      openingBalancesRoutes['/admin/accounting/opening-balances/read'],
    '/admin/accounting/opening-balances/new': openingBalancesRoutes['/admin/accounting/opening-balances/new'],
    '/admin/accounting/opening-balances/{id}':
      openingBalancesRoutes['/admin/accounting/opening-balances/{id}'],
    '/admin/accounting/period-closes': periodClosesRoutes['/admin/accounting/period-closes'],
    '/admin/accounting/period-closes/read': periodClosesRoutes['/admin/accounting/period-closes/read'],
    '/admin/accounting/period-closes/{id}/context':
      periodClosesRoutes['/admin/accounting/period-closes/{id}/context'],
    '/admin/accounting/period-closes/{id}': periodClosesRoutes['/admin/accounting/period-closes/{id}'],
    '/admin/accounting/books': accountingBooksRoutes['/admin/accounting/books'],
  },
  messages: MESSAGES,
})
