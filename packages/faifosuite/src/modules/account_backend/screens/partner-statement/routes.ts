import type { ServeContext } from '@faifoapp/ketjs'
import { formatMoney } from '../../../../ui/index.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { PAGE_SIZE } from '../../../backend/paging.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import { partnerRelationConfig } from '../../../partner_backend/relation-control.ts'
import {
  PERIOD_PARAMS,
  periodError,
  periodFields,
  periodInput,
  periodOf,
} from '../../components/period-fields.ts'
import { accountingListRoutes } from '../../list-route.ts'
import { companyCurrency, type Req } from '../../page.ts'
import { bookFormOf, initializeBooks } from '../../route-kit.ts'
import { partnerLedgerLineSearch } from '../../search.ts'
import { ledgerLine, ledgerLineColumns, ledgerLineView, openEntry, sumOf } from '../shared-lines.ts'

export const PARTNER_STATEMENT_PATH = '/admin/accounting/partner-statement'

const partners = (ctx: ServeContext, url: URL, req: Req, input: AnyRow) =>
  ctx.call('partner.listPartners', input, url, req) as Promise<AnyRow[]>

export const routes = accountingListRoutes({
  path: PARTNER_STATEMENT_PATH,
  needs: 'account.partnerStatement',
  spec: partnerLedgerLineSearch,
  marker: 'account-partner-statement',
  // Nothing is listed before a partner is chosen; one without a line in the period matches nothing.
  words: {
    title: 'partnerStatement.title',
    empty: 'partnerLedger.select',
    emptyHint: 'partnerLedger.selectHint',
  },
  columns: (_) => ledgerLineColumns(_, 'residual'),
  rows: async ({ ctx, url, req, _, target }) => {
    const partnerId = target.searchParams.get('partnerId')
    const period = periodOf(target)
    await initializeBooks(ctx, url, req)
    const [accounts, currency, lines] = (await Promise.all([
      ctx.call('account.listAccounts', {}, url, req),
      companyCurrency(ctx, url, req),
      partnerId && !period.inverted
        ? ctx.call('account.partnerStatement', { partnerId, ...periodInput(period) }, url, req)
        : [],
    ])) as [AnyRow[], unknown, AnyRow[]]
    return {
      unasked: !partnerId,
      rows: lines.map((row) => ledgerLine(_, accounts, row)),
      view: (row) => ledgerLineView(_, currency, row),
      summary: (matching) =>
        (
          [
            ['debit', 'debit'],
            ['credit', 'credit'],
            ['residual', 'amountResidual'],
          ] as const
        )
          .map(
            ([word, key]) =>
              `${_(`account_backend.partnerLedger.summary.${word}`)}: ${formatMoney(_, sumOf(matching, key), currency)}`,
          )
          .join(' · '),
    }
  },
  open: openEntry,
  // The form number is a caption: a reader without the setup grant still reads the book.
  description: async ({ ctx, url, req, _ }) => {
    const setup = await optionalRead<AnyRow | null>(ctx, 'account.getSetup', {}, url, req, null)
    const form = bookFormOf(setup, 'partner')
    return form ? _('account_backend.books.form', { form }) : undefined
  },
  filter: {
    params: ['partnerId', ...PERIOD_PARAMS],
    form: async ({ ctx, url, req, _, target }) => {
      const partnerId = target.searchParams.get('partnerId') ?? ''
      const period = periodOf(target)
      const [companies, first, held] = await Promise.all([
        ctx.call('company.listCompanies', {}, url, req) as Promise<AnyRow[]>,
        partners(ctx, url, req, { limit: PAGE_SIZE }),
        partnerId ? partners(ctx, url, req, { ids: [partnerId], includeArchived: true }) : [],
      ])
      // A company is a partner too, but its own books hold no balance with itself.
      const own = new Set(companies.map((company) => String(company.partnerId)))
      const outside = (row: AnyRow) => !own.has(String(row.id))
      const selected = held.find(outside)
      const error = partnerId && !selected ? _('account_backend.partnerLedger.filter.partnerError') : null
      const offered: AnyRow[] = [
        ...(selected ? [selected] : []),
        ...(error
          ? [{ id: partnerId, name: _('account_backend.partnerLedger.filter.unavailablePartner') }]
          : []),
        ...first.filter((row) => outside(row) && String(row.id) !== partnerId),
      ]
      const label = _('account_backend.field.partnerId')
      return {
        id: 'partner-statement-filter',
        submit: _('account_backend.action.calculate'),
        errors: [periodError(_, period), error].filter((item): item is string => Boolean(item)),
        fields: [
          {
            name: 'partnerId',
            label,
            error,
            relation: partnerRelationConfig(_, {
              name: 'partnerId',
              value: partnerId,
              partners: offered.map((row) => ({
                id: String(row.id),
                name: String(row.name),
                ref: row.ref ? String(row.ref) : null,
              })),
              fieldLabel: label,
              title: _('account_backend.relation.partners'),
              allowEmpty: true,
              excludeIds: [...own],
            }),
          },
          ...periodFields(_, period),
        ],
      }
    },
  },
})
