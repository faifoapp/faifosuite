// What a module that adds Accounting pages needs on the server; its browser half is `client-pages.ts`.
export type * from './components/page-data.ts'
export { type AccountingList, accountingList } from './list-route.ts'
export { configurationContext, movedForm } from './configuration-record.ts'
export { MATCH_WEIGHTS } from './screens/match-rules/form.ts'
export { MATCH_RULE_KIND, MATCH_RULES_PATH } from './screens/match-rules/paths.ts'
export {
  ASSET_STATES,
  assetListSearch,
  LOAN_STATES,
  loanListSearch,
  MATCH_RULE_STATES,
  matchRuleListSearch,
} from './search.ts'
export { recordModalCreateHref } from '../../ui/record-islands.tsx'
export { accountingPageView } from './components/page-view.tsx'
export { accountingClientPage, companyCurrency, forbidden, listReturn, requireFunction } from './page.ts'
export { inScope, scopeFields } from '../../ui/scope.ts'
