import { defineRecordModalIsland } from '../../ui/record-islands.tsx'
import { ACCOUNT_KIND } from './screens/accounts/paths.ts'
import { AUDIT_EVENT_KIND } from './screens/audit-log/paths.ts'
import { ENTRY_KIND } from './screens/entries/paths.ts'
import { JOURNAL_KIND } from './screens/journals/paths.ts'
import { MATCH_RULE_KIND } from './screens/match-rules/paths.ts'
import { TERM_KIND } from './screens/payment-terms/paths.ts'
import { CLOSE_PERIOD_KIND } from './screens/period-closes/paths.ts'
import { TAX_KIND } from './screens/taxes/paths.ts'

const CLIENT = 'accounting-record-modals.mjs'

export const accountingIslands = {
  'account.audit-event-modal': defineRecordModalIsland({
    kind: AUDIT_EVENT_KIND,
    client: CLIENT,
    export: 'auditEventModal',
  }),
  'account.account-modal': defineRecordModalIsland({
    kind: ACCOUNT_KIND,
    client: CLIENT,
    export: 'accountModal',
  }),
  'account.journal-modal': defineRecordModalIsland({
    kind: JOURNAL_KIND,
    client: CLIENT,
    export: 'journalModal',
  }),
  'account.tax-modal': defineRecordModalIsland({ kind: TAX_KIND, client: CLIENT, export: 'taxModal' }),
  'account.entry-modal': defineRecordModalIsland({ kind: ENTRY_KIND, client: CLIENT, export: 'entryModal' }),
  'account.close-period-modal': defineRecordModalIsland({
    kind: CLOSE_PERIOD_KIND,
    client: CLIENT,
    export: 'closePeriodModal',
  }),
  'account.match-rule-modal': defineRecordModalIsland({
    kind: MATCH_RULE_KIND,
    client: CLIENT,
    export: 'matchRuleModal',
  }),
  'account.term-modal': defineRecordModalIsland({ kind: TERM_KIND, client: CLIENT, export: 'termModal' }),
}
