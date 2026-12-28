import { TAX_AMOUNT_TYPES, TAX_USES } from '../../../account/functions.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import { viewerOf } from '../../../backend/screen.ts'
import { formatMoney } from '../../../../ui/index.ts'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { configurationContext, movedForm, movedFormPage, versionValue } from '../../configuration-record.ts'
import { accountingListRoutes, activeColumn, activeStatus } from '../../list-route.ts'
import { accountChoices, initializeBooks } from '../../route-kit.ts'
import { taxListSearch } from '../../search.ts'
import { labelOf, optionsOf } from '../shared.tsx'
import { TAX_KIND, TAXES_PATH } from './paths.ts'
import { taxValidity } from './validity.ts'

const form = { path: TAXES_PATH, kind: TAX_KIND }

export const routes = {
  ...accountingListRoutes({
    path: TAXES_PATH,
    needs: 'account.listTaxes',
    spec: taxListSearch,
    marker: 'account-tax',
    words: { title: 'taxes.title', empty: 'tax.empty', emptyHint: 'tax.emptyHint' },
    columns: (_) => [
      {
        key: 'name',
        label: _('account_backend.field.name'),
        priority: 'primary',
        width: 'wide',
        format: { kind: 'text', field: 'name' },
        sortKey: 'name',
      },
      { key: 'use', label: _('account_backend.field.typeTaxUse'), format: { kind: 'text', field: 'use' } },
      {
        key: 'computation',
        label: _('account_backend.field.amountType'),
        format: { kind: 'text', field: 'computation' },
      },
      {
        key: 'amount',
        label: _('account_backend.field.amount'),
        align: 'end',
        kind: 'number',
        format: { kind: 'text', field: 'amount' },
      },
      {
        key: 'account',
        label: _('account_backend.field.accountId'),
        format: { kind: 'text', field: 'account' },
      },
      {
        key: 'validity',
        label: _('account_backend.column.validity'),
        format: { kind: 'text', field: 'validity' },
      },
      {
        key: 'base',
        label: _('account_backend.column.includeBaseAmount'),
        format: { kind: 'text', field: 'base' },
      },
      activeColumn(_),
    ],
    rows: async ({ ctx, url, req, _ }) => {
      await initializeBooks(ctx, url, req)
      const [all, accounts, companies, viewer] = (await Promise.all([
        ctx.call('account.listTaxes', { includeArchived: true }, url, req),
        ctx.call('account.listAccounts', { includeArchived: true }, url, req),
        ctx.call('company.listCompanies', {}, url, req),
        viewerOf(ctx, url, req),
      ])) as [AnyRow[], AnyRow[], AnyRow[], { company?: unknown } | null]
      const codes = new Map(accounts.map((account) => [String(account.id), String(account.code)]))
      const names = new Map(all.map((tax) => [String(tax.id), String(tax.name)]))
      const currency = companies.find((company) => company.id === viewer?.company)?.currency
      const count = (use: string) => all.filter((row) => row.typeTaxUse === use).length
      return {
        rows: all,
        view: (row) => ({
          id: String(row.id),
          name: String(row.name),
          use: labelOf(_, 'taxUse', row.typeTaxUse),
          computation: labelOf(_, 'taxAmountType', row.amountType),
          amount:
            row.amountType === 'fixed' ? formatMoney(_, row.amount, currency) : `${String(row.amount)}%`,
          account: codes.get(String(row.accountId)) ?? '—',
          validity: row.successorId
            ? _('account_backend.validity.next', {
                validity: taxValidity(_, row),
                date: String(row.successorFrom).slice(0, 10),
                tax: names.get(String(row.successorId)) ?? '—',
              })
            : taxValidity(_, row),
          base: _(row.includeBaseAmount ? 'account_backend.yes' : 'account_backend.no'),
          status: activeStatus(row),
        }),
        summary: [
          `${_('account_backend.tax.summary.total')}: ${all.length}`,
          `${_('account_backend.tax.summary.sale')}: ${count('sale')}`,
          `${_('account_backend.tax.summary.purchase')}: ${count('purchase')}`,
        ].join(' · '),
      }
    },
    open: () => ({ kind: 'record', record: TAX_KIND }),
    create: { needs: 'account.saveTax', href: (url) => recordModalCreateHref(url, { kind: TAX_KIND }) },
    moved: ({ url }) => movedForm(url, form),
  }),
  [`${TAXES_PATH}/new`]: movedFormPage(form),
  [`${TAXES_PATH}/{id}/context`]: configurationContext({
    needs: 'account.listTaxes',
    save: 'account.saveTax',
    words: ['account_backend.', 'account.error.'],
    find: async ({ ctx, url, req }, id) =>
      ((await ctx.call('account.listTaxes', { includeArchived: true }, url, req)) as AnyRow[]).find(
        (row) => String(row.id) === id,
      ),
    values: (row) => ({
      name: String(row?.name ?? ''),
      description: String(row?.description ?? ''),
      typeTaxUse: String(row?.typeTaxUse ?? 'sale'),
      amountType: String(row?.amountType ?? 'percent'),
      amount: String(row?.amount ?? '0'),
      accountId: String(row?.accountId ?? ''),
      validFrom: String(row?.validFrom ?? '').slice(0, 10),
      validTo: String(row?.validTo ?? '').slice(0, 10),
      sequence: String(row?.sequence ?? 10),
      includeBaseAmount: row?.includeBaseAmount === true,
      active: row ? row.active !== false : true,
      ...versionValue(row),
    }),
    choices: async ({ ctx, url, req }) => {
      const _ = ctx.translate(ctx.localeOf(url, req))
      const accounts = (await ctx.call('account.listAccounts', {}, url, req)) as AnyRow[]
      return {
        typeTaxUse: optionsOf(_, 'taxUse', TAX_USES),
        amountType: optionsOf(_, 'taxAmountType', TAX_AMOUNT_TYPES),
        accountId: accountChoices(_, accounts, true),
      }
    },
  }),
}
