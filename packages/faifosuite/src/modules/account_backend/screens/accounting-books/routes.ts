import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { formatMoney } from '../../../../ui/index.ts'
import { inScope, scopeFields } from '../../../../ui/scope.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import { choices } from '../../../backend/screen.ts'
import { bookCsv } from '../../books-csv.ts'
import type { PageData, PageField } from '../../components/page-data.ts'
import { accountingPageView } from '../../components/page-view.tsx'
import { periodFields, periodOf } from '../../components/period-fields.ts'
import { accountingClientPage, companyCurrency, requireFunction } from '../../page.ts'
import type { Issue } from '../../route-kit.ts'

export const BOOKS_PATH = '/admin/accounting/books'
const BOOKS = ['general_journal', 'general_ledger', 'account_detail', 'cash', 'bank', 'partner']

export const routes = {
  [BOOKS_PATH]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET') return text('GET', { status: 405 })
      await requireFunction(ctx, 'account.accountingBook', url, req)
      const asked = (name: string) => url.searchParams.get(name) ?? ''
      const book = asked('book') || 'general_journal'
      const { dateFrom, dateTo } = periodOf(url)
      const [accountId, journalId, partnerId] = [asked('accountId'), asked('journalId'), asked('partnerId')]
      const read = (account: string) =>
        ctx.call(
          'account.accountingBook',
          {
            book,
            dateFrom,
            dateTo,
            ...(account ? { accountId: account } : {}),
            ...(journalId ? { journalId } : {}),
            ...(partnerId ? { partnerId } : {}),
          },
          url,
          req,
        ) as Promise<AnyRow>
      const answer = dateFrom && dateTo ? await read(accountId) : null
      // Switching from the cash book to the bank book carries the cash account along in the form. The
      // book is not kept for it, so the book opens on its own first account instead of refusing a
      // choice nobody made for it.
      const outside = (answer?.errors as Issue[] | undefined)?.some(
        (issue) => issue.code === 'account.error.accountBookAccountOutside',
      )
      const result = outside && accountId ? await read('') : answer
      const failed = Boolean(result?.errors)
      const rows = failed ? [] : ((result?.rows as AnyRow[] | undefined) ?? [])
      if (asked('format') === 'csv' && result && !failed)
        return bookCsv(ctx.translate(ctx.localeOf(url, req)), result, rows)
      const csv = new URL(url)
      csv.searchParams.set('format', 'csv')
      if (result?.accountId) csv.searchParams.set('accountId', String(result.accountId))
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.books.title',
        view: accountingPageView,
        prepare: async (_) => {
          const [journals, currency] = await Promise.all([
            ctx.call('account.listJournals', {}, url, req) as Promise<AnyRow[]>,
            companyCurrency(ctx, url, req),
          ])
          const money = (value: unknown) => formatMoney(_, value, currency)
          const accounts = (result?.accounts as AnyRow[] | undefined) ?? []
          const partners = (result?.partners as AnyRow[] | undefined) ?? []
          const shown = failed ? null : result
          // Only the general journal runs across every account at once, and it has no balance to carry.
          const ledger = shown?.opening !== null && shown?.opening !== undefined
          const byPartner = shown?.book === 'partner'
          const field = (key: string) => _(`account_backend.field.${key}`)
          const word = (key: string) => _(`account_backend.books.${key}`)
          const fields: PageField[] = [
            ...periodFields(_, periodOf(url), { required: true }),
            {
              name: 'book',
              label: word('book'),
              type: 'select',
              value: book,
              options: BOOKS.map((value) => ({ value, label: word(value) })),
            },
            // Only the accounts this book is kept for, once the book has been read.
            ...(book !== 'general_journal' && accounts.length
              ? [
                  {
                    name: 'accountId',
                    label: field('accountId'),
                    type: 'select' as const,
                    value: String(result?.accountId ?? ''),
                    help: word('accountHint'),
                    options: accounts.map((account) => ({
                      value: String(account.id),
                      label: `${account.code} · ${account.name}`,
                    })),
                  },
                ]
              : []),
            {
              name: 'journalId',
              label: field('journalId'),
              type: 'select',
              value: journalId,
              options: choices(journals, true),
            },
            ...(byPartner
              ? [
                  {
                    name: 'partnerId',
                    label: field('partnerId'),
                    type: 'select' as const,
                    value: partnerId,
                    options: [
                      { value: '', label: word('allPartners') },
                      ...partners.map((row) => ({ value: String(row.id), label: String(row.name) })),
                    ],
                  },
                ]
              : []),
          ]
          return {
            title: _('account_backend.books.title'),
            description: shown?.form
              ? _('account_backend.books.form', { form: String(shown.form) })
              : undefined,
            filter: {
              id: 'account-books-filter',
              action: BOOKS_PATH,
              method: 'get',
              submit: _('account_backend.action.calculate'),
              hidden: scopeFields(url),
              fields,
              errors: (result?.errors as Issue[] | undefined)?.map((issue) =>
                issue.code ? _(issue.code) : String(issue.message),
              ),
            },
            blocks: [
              ...(shown
                ? [
                    {
                      kind: 'totals' as const,
                      items: [
                        ...(ledger
                          ? [{ id: 'opening', label: word('opening'), value: money(shown.opening) }]
                          : []),
                        { id: 'debit', label: field('debit'), value: money(shown.debit) },
                        { id: 'credit', label: field('credit'), value: money(shown.credit) },
                        ...(ledger
                          ? [{ id: 'closing', label: word('closing'), value: money(shown.closing) }]
                          : []),
                      ],
                    },
                  ]
                : []),
              {
                kind: 'table',
                id: 'account-book',
                title: word('result'),
                description: word('resultHint'),
                actions: rows.length
                  ? [{ label: word('csv'), href: `${csv.pathname}${csv.search}`, file: true }]
                  : undefined,
                columns: [
                  // The row opens its entry from the first column, so the entry's number leads.
                  { key: 'entry', label: field('entry'), kind: 'identifier', priority: 'primary' },
                  { key: 'date', label: field('accountingDate'), kind: 'date' },
                  { key: 'journal', label: field('journalId') },
                  // A book kept for one account names the other side; the journal, the account itself.
                  {
                    key: ledger ? 'contra' : 'account',
                    label: ledger ? word('contra') : field('accountId'),
                  },
                  ...(byPartner ? [{ key: 'partner', label: field('partnerId') }] : []),
                  { key: 'description', label: word('description'), wide: true },
                  { key: 'debit', label: field('debit'), kind: 'currency' },
                  { key: 'credit', label: field('credit'), kind: 'currency' },
                  ...(ledger ? [{ key: 'running', label: word('running'), kind: 'currency' as const }] : []),
                ],
                rows: rows.map((row) => ({
                  id: String(row.id),
                  href: inScope(url, `/admin/accounting/entries/${encodeURIComponent(String(row.moveId))}`),
                  cells: {
                    entry: String(row.moveName),
                    date: String(row.accountingDate),
                    journal: String(row.journalCode),
                    account: String(row.accountCode ?? ''),
                    contra: String(row.contraAccountCodes ?? ''),
                    partner: String(row.partnerName ?? ''),
                    description: String(row.description ?? ''),
                    debit: money(row.debit),
                    credit: money(row.credit),
                    running: ledger ? money(row.runningBalance) : '',
                  },
                })),
                empty: shown
                  ? { title: word('empty'), message: word('emptyHint') }
                  : { title: word('choose'), message: word('chooseHint') },
              },
            ],
          }
        },
      })
    },
}
