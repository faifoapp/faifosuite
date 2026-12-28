import { ACCOUNT_TYPES } from '../../../account/functions.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { configurationContext, movedForm, movedFormPage, versionValue } from '../../configuration-record.ts'
import { accountingListRoutes, activeColumn, activeStatus } from '../../list-route.ts'
import { accountName } from '../../route-kit.ts'
import { accountListSearch } from '../../search.ts'
import { labelOf, optionsOf } from '../shared.tsx'
import { ACCOUNT_KIND, ACCOUNTS_PATH } from './paths.ts'

const form = { path: ACCOUNTS_PATH, kind: ACCOUNT_KIND }

export const routes = {
  ...accountingListRoutes({
    path: ACCOUNTS_PATH,
    needs: 'account.listAccounts',
    spec: accountListSearch,
    marker: 'account-account',
    words: { title: 'accounts.title', empty: 'account.empty', emptyHint: 'account.emptyHint' },
    columns: (_) => [
      {
        key: 'code',
        label: _('account_backend.field.code'),
        priority: 'primary',
        width: 'medium',
        format: { kind: 'text', field: 'code' },
        sortKey: 'code',
      },
      {
        key: 'name',
        label: _('account_backend.field.name'),
        width: 'wide',
        format: { kind: 'text', field: 'name' },
        sortKey: 'displayName',
      },
      {
        key: 'type',
        label: _('account_backend.field.accountType'),
        format: { kind: 'text', field: 'type' },
        sortKey: 'accountType',
      },
      {
        key: 'reconcile',
        label: _('account_backend.field.reconcile'),
        format: { kind: 'text', field: 'reconcile' },
      },
      activeColumn(_),
    ],
    rows: async ({ ctx, url, req, _ }) => {
      const all = (await ctx.call('account.listAccounts', { includeArchived: true }, url, req)) as AnyRow[]
      const count = (...families: string[]) =>
        all.filter((row) => families.some((family) => String(row.accountType).startsWith(family))).length
      return {
        // The reader's language decides what a standard account is called, so the name the bar
        // searches and sorts is on the row.
        rows: all.map((row) => ({ ...row, displayName: accountName(_, row) })),
        view: (row) => ({
          id: String(row.id),
          code: String(row.code),
          name: String(row.displayName),
          type: labelOf(_, 'accountType', row.accountType),
          reconcile: _(row.reconcile ? 'account_backend.yes' : 'account_backend.no'),
          status: activeStatus(row),
        }),
        summary: [
          `${_('account_backend.account.summary.total')}: ${all.length}`,
          `${_('account_backend.account.summary.asset')}: ${count('asset')}`,
          `${_('account_backend.account.summary.liability')}: ${count('liability', 'equity')}`,
          `${_('account_backend.account.summary.profit')}: ${count('income', 'expense')}`,
        ].join(' · '),
      }
    },
    open: () => ({ kind: 'record', record: ACCOUNT_KIND }),
    create: {
      needs: 'account.saveAccount',
      href: (url) => recordModalCreateHref(url, { kind: ACCOUNT_KIND }),
    },
    moved: ({ url }) => movedForm(url, form),
  }),
  [`${ACCOUNTS_PATH}/new`]: movedFormPage(form),
  [`${ACCOUNTS_PATH}/{id}/context`]: configurationContext({
    needs: 'account.listAccounts',
    save: 'account.saveAccount',
    words: ['account_backend.', 'account.error.'],
    find: async ({ ctx, url, req }, id) =>
      ((await ctx.call('account.listAccounts', { includeArchived: true }, url, req)) as AnyRow[]).find(
        (row) => String(row.id) === id,
      ),
    values: (row) => ({
      code: String(row?.code ?? ''),
      name: String(row?.name ?? ''),
      accountType: String(row?.accountType ?? ACCOUNT_TYPES[0]),
      reconcile: row?.reconcile === true,
      active: row ? row.active !== false : true,
      ...versionValue(row),
    }),
    choices: async ({ ctx, url, req }) => ({
      accountType: optionsOf(ctx.translate(ctx.localeOf(url, req)), 'accountType', ACCOUNT_TYPES),
    }),
    // A bundled account reads under its English name in an English session, so say which name
    // this form edits.
    details: ({ ctx, url, req }, row) =>
      row.nameEn
        ? [
            {
              id: 'nameEn',
              label: ctx.translate(ctx.localeOf(url, req))('account_backend.field.nameEn'),
              value: String(row.nameEn),
            },
          ]
        : undefined,
  }),
}
