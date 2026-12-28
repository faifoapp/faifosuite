import { JOURNAL_TYPES } from '../../../account/functions.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { configurationContext, movedForm, movedFormPage, versionValue } from '../../configuration-record.ts'
import { accountingListRoutes, activeColumn, activeStatus } from '../../list-route.ts'
import { accountChoices, accountLabel, initializeBooks } from '../../route-kit.ts'
import { journalListSearch } from '../../search.ts'
import { labelOf, optionsOf } from '../shared.tsx'
import { JOURNAL_KIND, JOURNALS_PATH } from './paths.ts'

const form = { path: JOURNALS_PATH, kind: JOURNAL_KIND }

export const routes = {
  ...accountingListRoutes({
    path: JOURNALS_PATH,
    needs: 'account.listJournals',
    spec: journalListSearch,
    marker: 'account-journal',
    words: { title: 'journals.title', empty: 'journal.empty', emptyHint: 'journal.emptyHint' },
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
        sortKey: 'name',
      },
      { key: 'type', label: _('account_backend.field.type'), format: { kind: 'text', field: 'type' } },
      {
        key: 'account',
        label: _('account_backend.field.defaultAccountId'),
        width: 'wide',
        format: { kind: 'text', field: 'account' },
      },
      activeColumn(_),
    ],
    rows: async ({ ctx, url, req, _ }) => {
      await initializeBooks(ctx, url, req)
      const [all, accounts] = (await Promise.all([
        ctx.call('account.listJournals', { includeArchived: true }, url, req),
        ctx.call('account.listAccounts', { includeArchived: true }, url, req),
      ])) as [AnyRow[], AnyRow[]]
      const count = (...types: string[]) => all.filter((row) => types.includes(String(row.type))).length
      return {
        rows: all,
        view: (row) => ({
          id: String(row.id),
          code: String(row.code),
          name: String(row.name),
          type: labelOf(_, 'journalType', row.type),
          account: row.defaultAccountId ? accountLabel(_, accounts, row.defaultAccountId) : '—',
          status: activeStatus(row),
        }),
        summary: [
          `${_('account_backend.journal.summary.total')}: ${all.length}`,
          `${_('account_backend.journal.summary.sale')}: ${count('sale')}`,
          `${_('account_backend.journal.summary.purchase')}: ${count('purchase')}`,
          `${_('account_backend.journal.summary.liquidity')}: ${count('bank', 'cash')}`,
        ].join(' · '),
      }
    },
    open: () => ({ kind: 'record', record: JOURNAL_KIND }),
    create: {
      needs: 'account.saveJournal',
      href: (url) => recordModalCreateHref(url, { kind: JOURNAL_KIND }),
    },
    moved: ({ url }) => movedForm(url, form),
  }),
  [`${JOURNALS_PATH}/new`]: movedFormPage(form),
  [`${JOURNALS_PATH}/{id}/context`]: configurationContext({
    needs: 'account.listJournals',
    save: 'account.saveJournal',
    words: ['account_backend.', 'account.error.'],
    find: async ({ ctx, url, req }, id) =>
      ((await ctx.call('account.listJournals', { includeArchived: true }, url, req)) as AnyRow[]).find(
        (row) => String(row.id) === id,
      ),
    values: (row) => ({
      code: String(row?.code ?? ''),
      name: String(row?.name ?? ''),
      type: String(row?.type ?? JOURNAL_TYPES[0]),
      defaultAccountId: String(row?.defaultAccountId ?? ''),
      active: row ? row.active !== false : true,
      ...versionValue(row),
    }),
    choices: async ({ ctx, url, req }) => {
      const _ = ctx.translate(ctx.localeOf(url, req))
      const accounts = (await ctx.call('account.listAccounts', {}, url, req)) as AnyRow[]
      return {
        type: optionsOf(_, 'journalType', JOURNAL_TYPES),
        defaultAccountId: accountChoices(_, accounts, true),
      }
    },
  }),
}
