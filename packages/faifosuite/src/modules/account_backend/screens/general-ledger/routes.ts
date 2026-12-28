import { formatMoney } from '../../../../ui/index.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import {
  PERIOD_PARAMS,
  periodError,
  periodFields,
  periodInput,
  periodOf,
} from '../../components/period-fields.ts'
import { accountingListRoutes } from '../../list-route.ts'
import { companyCurrency } from '../../page.ts'
import { accountOptions, accountRelationConfig } from '../../relation-control.ts'
import { accountName, bookFormOf, initializeBooks } from '../../route-kit.ts'
import { generalLedgerLineSearch } from '../../search.ts'
import { ledgerLine, ledgerLineColumns, ledgerLineView, openEntry, sumOf } from '../shared-lines.ts'

export const GENERAL_LEDGER_PATH = '/admin/accounting/general-ledger'

export const routes = accountingListRoutes({
  path: GENERAL_LEDGER_PATH,
  needs: 'account.generalLedger',
  spec: generalLedgerLineSearch,
  marker: 'account-general-ledger',
  words: { title: 'generalLedger.title', empty: 'ledger.empty', emptyHint: 'ledger.emptyHint' },
  columns: (_) => ledgerLineColumns(_, 'contra'),
  rows: async ({ ctx, url, req, _, target }) => {
    const accountId = target.searchParams.get('accountId')
    const period = periodOf(target)
    await initializeBooks(ctx, url, req)
    const [accounts, currency, lines] = (await Promise.all([
      ctx.call('account.listAccounts', {}, url, req),
      companyCurrency(ctx, url, req),
      period.inverted
        ? []
        : ctx.call(
            'account.generalLedger',
            { ...(accountId ? { accountId } : {}), ...periodInput(period) },
            url,
            req,
          ),
    ])) as [AnyRow[], unknown, AnyRow[]]
    return {
      rows: lines.map((row) => ledgerLine(_, accounts, row)),
      view: (row) => ledgerLineView(_, currency, row),
      summary: (matching) =>
        [
          `${_('account_backend.ledger.summary.lines')}: ${matching.length}`,
          ...(['debit', 'credit'] as const).map(
            (key) =>
              `${_(`account_backend.ledger.summary.${key}`)}: ${formatMoney(_, sumOf(matching, key), currency)}`,
          ),
        ].join(' · '),
    }
  },
  open: openEntry,
  // The form number is a caption: a reader without the setup grant still reads the book.
  description: async ({ ctx, url, req, _ }) => {
    const setup = await optionalRead<AnyRow | null>(ctx, 'account.getSetup', {}, url, req, null)
    const form = bookFormOf(setup, 'general_ledger')
    return form ? _('account_backend.books.form', { form }) : undefined
  },
  filter: {
    params: ['accountId', ...PERIOD_PARAMS],
    form: async ({ ctx, url, req, _, target }) => {
      const accountId = target.searchParams.get('accountId') ?? ''
      const period = periodOf(target)
      const accounts = (await ctx.call('account.listAccounts', {}, url, req)) as AnyRow[]
      const unknown = Boolean(accountId) && !accounts.some((row) => String(row.id) === accountId)
      const label = _('account_backend.field.accountId')
      const error = unknown ? _('account_backend.ledger.filter.accountError') : null
      const offered = accounts.map((row) => ({ ...row, name: accountName(_, row) }))
      return {
        id: 'general-ledger-filter',
        submit: _('account_backend.action.calculate'),
        errors: [periodError(_, period), error].filter((item): item is string => Boolean(item)),
        fields: [
          {
            name: 'accountId',
            label,
            error,
            relation: accountRelationConfig(_, {
              name: 'accountId',
              label,
              value: accountId,
              accounts: accountOptions(
                unknown
                  ? [
                      {
                        id: accountId,
                        code: accountId,
                        name: _('account_backend.ledger.filter.unavailableAccount'),
                      },
                      ...offered,
                    ]
                  : offered,
              ),
              allowEmpty: true,
            }),
          },
          ...periodFields(_, period),
        ],
      }
    },
  },
})
