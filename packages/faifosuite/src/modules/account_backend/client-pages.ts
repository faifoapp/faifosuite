import { clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords, type PageOutline, rowListOutline } from '../../ui/framed-page.tsx'
import { accountingListView } from './components/list-view.tsx'
import { accountingPageView } from './components/page-view.tsx'
import { ACCOUNTS_PATH } from './screens/accounts/paths.ts'
import { AUDIT_LOG_PATH } from './screens/audit-log/paths.ts'
import { ENTRIES_PATH } from './screens/entries/paths.ts'
import { FOLLOW_UPS_PATH } from './screens/follow-ups/paths.ts'
import { JOURNALS_PATH } from './screens/journals/paths.ts'
import { OPENING_PATH } from './screens/opening-balances/paths.ts'
import { OVERVIEW_PATH } from './screens/overview/paths.ts'
import { accountingOverviewView } from './screens/overview/view.tsx'
import { pageTitles } from './screens/page-titles.ts'
import { TERMS_PATH } from './screens/payment-terms/paths.ts'
import { CLOSES_PATH } from './screens/period-closes/paths.ts'
import { TAX_CHANGES_PATH } from './screens/tax-changes/paths.ts'
import { TAXES_PATH } from './screens/taxes/paths.ts'

export { accountingFilterSearch } from './filter-search.ts'

const base = '/admin/accounting'

type Title = keyof typeof pageTitles.vi

const page = framedPageRoute(outlineWords('account_backend', pageTitles))
const named = (title: Title) => `account_backend.${title}`

const list = (path: string, title: Title) =>
  page(path, accountingListView, { title: named(title), shape: 'list', islands: rowListOutline })

const board = (path: string, title: Title) =>
  page(path, accountingPageView, { title: named(title), shape: 'board' })

/** A record is named by its answer: until then the page says what kind of record it is. */
const record = (path: string, title: Title) =>
  page(path, accountingPageView, {
    title: named(title),
    shape: 'record',
    width: 'wide',
    actions: 'none',
  } satisfies PageOutline)

/** The Accounting pages the client opens, each with the view its server route renders and its outline until then. */
export const accountingClientPages = clientPages(
  [
    page(OVERVIEW_PATH, accountingOverviewView, { title: named('overview.title'), shape: 'board' }),
    list(ENTRIES_PATH, 'entries.title'),
    list(OPENING_PATH, 'opening.title'),
    list(CLOSES_PATH, 'close.title'),
    list(FOLLOW_UPS_PATH, 'follow.title'),
    list(ACCOUNTS_PATH, 'accounts.title'),
    list(JOURNALS_PATH, 'journals.title'),
    list(TAXES_PATH, 'taxes.title'),
    list(TERMS_PATH, 'terms.title'),
    list(AUDIT_LOG_PATH, 'audit.title'),
    list(`${base}/general-ledger`, 'generalLedger.title'),
    list(`${base}/partner-statement`, 'partnerStatement.title'),
    board(TAX_CHANGES_PATH, 'taxChange.title'),
    board(`${base}/defaults`, 'defaults.title'),
    board(`${base}/trial-balance`, 'trialBalance.title'),
    board(`${base}/books`, 'books.title'),
    board(`${base}/nettings`, 'netting.title'),
    record(`${OPENING_PATH}/new`, 'opening.create'),
    record(`${OPENING_PATH}/{id}`, 'opening.title'),
    record(`${CLOSES_PATH}/{id}`, 'close.title'),
    record(`${FOLLOW_UPS_PATH}/{id}`, 'follow.title'),
  ],
  'data-accounting-client-pages-ready',
)
