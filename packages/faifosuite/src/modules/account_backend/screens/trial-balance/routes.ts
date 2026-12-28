import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { formatMoney } from '../../../../ui/index.ts'
import { inScope, scopeFields } from '../../../../ui/scope.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import type { PageData } from '../../components/page-data.ts'
import { accountingPageView } from '../../components/page-view.tsx'
import { periodError, periodFields, periodInput, periodOf } from '../../components/period-fields.ts'
import { accountingClientPage, companyCurrency, requireFunction } from '../../page.ts'
import { accountName } from '../../route-kit.ts'
import { sumOf } from '../shared-lines.ts'

export const TRIAL_BALANCE_PATH = '/admin/accounting/trial-balance'
const AMOUNTS = ['openingDebit', 'openingCredit', 'debit', 'credit', 'closingDebit', 'closingCredit'] as const

export const routes = {
  [TRIAL_BALANCE_PATH]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      await requireFunction(ctx, 'account.trialBalance', url, req)
      const period = periodOf(url)
      const showingAll = url.searchParams.get('all') === '1'
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.trialBalance.title',
        view: accountingPageView,
        prepare: async (_) => {
          const [every, currency] = (await Promise.all([
            period.inverted
              ? []
              : ctx.call(
                  'account.trialBalance',
                  { ...periodInput(period), balances: true, includeEmpty: true },
                  url,
                  req,
                ),
            companyCurrency(ctx, url, req),
          ])) as [AnyRow[], unknown]
          // The table leaves out accounts with no balance and no movement, and says how many.
          const moving = every.filter((row) => AMOUNTS.some((key) => Number(row[key] ?? 0) !== 0))
          const hidden = every.length - moving.length
          const rows = [...(showingAll ? every : moving)].sort((a, b) =>
            String(a.code ?? '').localeCompare(String(b.code ?? ''), undefined, { numeric: true }),
          )
          const toggle = new URL(url)
          if (showingAll) toggle.searchParams.delete('all')
          else toggle.searchParams.set('all', '1')
          const money = (value: unknown) => formatMoney(_, value ?? '0', currency)
          // A ledger where every entry balances keeps each pair of columns equal.
          const balanced = (['opening', '', 'closing'] as const).every((side) => {
            const [debit, credit] = side ? [`${side}Debit`, `${side}Credit`] : ['debit', 'credit']
            return sumOf(rows, debit!) === sumOf(rows, credit!)
          })
          // The balance carries its own date window into the ledger, so the rows opened are the ones
          // that produced the number.
          const ledger = (row: AnyRow) => {
            const target = new URL(inScope(url, '/admin/accounting/general-ledger'), url)
            target.searchParams.set('accountId', String(row.accountId))
            for (const [key, value] of Object.entries(periodInput(period)))
              target.searchParams.set(key, value)
            return `${target.pathname}${target.search}`
          }
          const error = periodError(_, period)
          return {
            title: _('account_backend.trialBalance.title'),
            filter: {
              id: 'trial-balance-filter',
              action: TRIAL_BALANCE_PATH,
              method: 'get',
              submit: _('account_backend.action.calculate'),
              hidden: { ...scopeFields(url), ...(showingAll ? { all: '1' } : {}) },
              fields: periodFields(_, period),
              errors: error ? [error] : undefined,
            },
            blocks: [
              {
                kind: 'totals',
                items: [
                  ...(['debit', 'credit'] as const).map((key) => ({
                    id: key,
                    label: _(`account_backend.trial.column.${key}`),
                    value: money(sumOf(rows, key)),
                  })),
                  {
                    id: 'balanced',
                    label: _('account_backend.trial.summary.check'),
                    value: _(`account_backend.trial.summary.${balanced ? 'balanced' : 'unbalanced'}`),
                  },
                ],
              },
              {
                kind: 'table',
                id: 'trial-balance',
                title: _('account_backend.trial.result.title'),
                description: showingAll
                  ? _('account_backend.trial.result.all')
                  : hidden
                    ? _('account_backend.trial.result.hidden', { count: String(hidden) })
                    : _('account_backend.trial.result.hint'),
                actions:
                  showingAll || hidden
                    ? [
                        {
                          label: showingAll
                            ? _('account_backend.trial.hideEmpty')
                            : _('account_backend.trial.showAll', { count: String(hidden) }),
                          href: `${toggle.pathname}${toggle.search}`,
                        },
                      ]
                    : undefined,
                columns: [
                  { key: 'code', label: _('account_backend.field.code'), priority: 'primary' },
                  { key: 'name', label: _('account_backend.field.name'), wide: true },
                  ...AMOUNTS.map((key) => ({
                    key,
                    label: _(`account_backend.trial.column.${key}`),
                    kind: 'currency' as const,
                  })),
                ],
                rows: rows.map((row) => ({
                  id: String(row.id ?? row.accountId),
                  href: ledger(row),
                  cells: {
                    code: String(row.code),
                    name: accountName(_, row),
                    ...Object.fromEntries(AMOUNTS.map((key) => [key, money(row[key])])),
                  },
                })),
                empty: {
                  title: _('account_backend.trial.empty'),
                  message: _('account_backend.trial.emptyHint'),
                },
              },
            ],
          }
        },
      })
    },
}
