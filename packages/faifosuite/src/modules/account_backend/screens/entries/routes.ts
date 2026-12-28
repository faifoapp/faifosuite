import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { inScope } from '../../../../ui/scope.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import { choices } from '../../../backend/screen.ts'
import { partnerRelationConfig } from '../../../partner_backend/relation-control.ts'
import { configurationContext, movedForm } from '../../configuration-record.ts'
import { accountingListRoutes } from '../../list-route.ts'
import { MOVE_STATES } from '../../../account/vocabulary.ts'
import { initializeBooks } from '../../route-kit.ts'
import { journalEntryListSearch } from '../../search.ts'
import { accountMoveRoute } from '../move/routes.ts'
import { labelOf, moveTitle } from '../shared.tsx'
import { ENTRIES_PATH, ENTRY_KIND } from './paths.ts'

export const routes = {
  ...accountingListRoutes({
    path: ENTRIES_PATH,
    needs: 'account.listMoves',
    spec: journalEntryListSearch,
    marker: 'account-entry',
    words: { title: 'entries.title', empty: 'entry.empty', emptyHint: 'entry.emptyHint' },
    columns: (_) => [
      {
        key: 'name',
        label: _('account_backend.field.name'),
        priority: 'primary',
        width: 'wide',
        format: { kind: 'text', field: 'title' },
        sortKey: 'name',
      },
      {
        key: 'date',
        label: _('account_backend.field.date'),
        format: { kind: 'text', field: 'date' },
        sortKey: 'accountingDate',
      },
      {
        key: 'reference',
        label: _('account_backend.field.ref'),
        width: 'wide',
        format: { kind: 'text', field: 'ref' },
      },
      {
        key: 'state',
        label: _('account_backend.field.state'),
        kind: 'status',
        format: {
          kind: 'status',
          field: 'state',
          tones: Object.fromEntries(
            MOVE_STATES.map((state) => [
              state,
              {
                label: labelOf(_, 'moveState', state),
                tone: state === 'posted' ? ('positive' as const) : ('neutral' as const),
              },
            ]),
          ),
        },
      },
    ],
    rows: async ({ ctx, url, req, _ }) => {
      await initializeBooks(ctx, url, req)
      const all = (await ctx.call('account.listMoves', { moveType: 'entry' }, url, req)) as AnyRow[]
      const count = (state: string) => all.filter((row) => row.state === state).length
      return {
        rows: all,
        view: (row) => ({
          id: String(row.id),
          title: moveTitle(_, row),
          date: String(row.accountingDate ?? row.date).slice(0, 10),
          ref: String(row.ref ?? '—'),
          state: String(row.state),
        }),
        summary: [
          `${_('account_backend.entry.summary.total')}: ${all.length}`,
          `${_('account_backend.entry.summary.draft')}: ${count('draft')}`,
          `${_('account_backend.entry.summary.posted')}: ${count('posted')}`,
        ].join(' · '),
      }
    },
    open: (url) => ({
      kind: 'page',
      path: inScope(url, ENTRIES_PATH).replace(ENTRIES_PATH, `${ENTRIES_PATH}/{id}`),
    }),
    create: {
      needs: 'account.createMove',
      href: (url) => recordModalCreateHref(url, { kind: ENTRY_KIND }),
    },
    moved: ({ url }) => movedForm(url, { path: ENTRIES_PATH, kind: ENTRY_KIND }),
  }),
  [`${ENTRIES_PATH}/{id}/context`]: configurationContext({
    needs: 'account.listMoves',
    save: 'account.createMove',
    words: ['account_backend.', 'account.error.'],
    // Only a new entry opens over the list; an existing one is a page.
    find: async () => undefined,
    values: () => ({ journalId: '', date: '', ref: '', partnerId: '' }),
    choices: async ({ ctx, url, req }) => {
      const journals = (await ctx.call('account.listJournals', {}, url, req)) as AnyRow[]
      // A manual entry belongs in the general journal, so that one is offered first.
      const general = (row: AnyRow) => row.type === 'general'
      return {
        journalId: choices([...journals.filter(general), ...journals.filter((row) => !general(row))]),
      }
    },
    relations: async ({ ctx, url, req }) => {
      const _ = ctx.translate(ctx.localeOf(url, req))
      const [partners, companies] = (await Promise.all([
        ctx.call('partner.listPartners', {}, url, req),
        ctx.call('company.listCompanies', {}, url, req),
      ])) as [Array<{ id: string; name: string; ref?: string | null }>, AnyRow[]]
      const own = new Set(companies.map((company) => company.partnerId))
      return {
        partnerId: partnerRelationConfig(_, {
          partners: partners.filter((partner) => !own.has(partner.id)),
          fieldLabel: _('account_backend.field.partnerId'),
          title: _('account_backend.relation.partners'),
          allowEmpty: true,
        }),
      }
    },
  }),
  '/admin/accounting/entries/{id}': accountMoveRoute('entry'),
}
