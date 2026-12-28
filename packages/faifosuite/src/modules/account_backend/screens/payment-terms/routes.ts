import type { Translator } from '@faifoapp/ketjs'
import { PAYMENT_TERM_DELAY_TYPES, PAYMENT_TERM_VALUES } from '../../../account/functions.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import { selectionLabel } from '../../../backend/screen.ts'
import { recordModalCreateHref, recordModalHref } from '../../../../ui/record-islands.tsx'
import { configurationContext, movedForm } from '../../configuration-record.ts'
import { accountingListRoutes, activeColumn, activeStatus } from '../../list-route.ts'
import { paymentTermListSearch } from '../../search.ts'
import { optionsOf } from '../shared.tsx'
import { TERM_KIND, TERMS_PATH } from './paths.ts'

const linesOf = (row: AnyRow): AnyRow[] =>
  [...((row.lines as AnyRow[] | undefined) ?? [])].sort(
    (a, b) => Number(a.sequence ?? 0) - Number(b.sequence ?? 0),
  )

const lineValue = (_: Translator, line: AnyRow) =>
  `${String(line.valueAmount)}${line.value === 'percent' ? '%' : ''} · ${selectionLabel(_, 'account_backend', 'paymentTermValue', line.value)}`
const lineDelay = (_: Translator, line: AnyRow) =>
  selectionLabel(_, 'account_backend', 'paymentTermDelay', line.delayType)
/** What a term asks for, readable in its row without opening it. */
const milestone = (_: Translator, line: AnyRow) =>
  `${String(line.valueAmount)}${line.value === 'percent' ? '%' : ''} · ${lineDelay(_, line)}: ${String(line.nbDays ?? 0)}`

export const routes = {
  ...accountingListRoutes({
    path: TERMS_PATH,
    needs: 'account.listPaymentTerms',
    spec: paymentTermListSearch,
    marker: 'account-term',
    words: { title: 'terms.title', empty: 'term.empty', emptyHint: 'term.emptyHint' },
    columns: (_) => [
      {
        key: 'name',
        label: _('account_backend.field.name'),
        priority: 'primary',
        width: 'wide',
        format: { kind: 'text', field: 'name' },
        sortKey: 'name',
      },
      {
        key: 'lines',
        label: _('account_backend.term.milestones.title'),
        width: 'wide',
        format: { kind: 'text', field: 'lines' },
      },
      { key: 'note', label: _('account_backend.field.note'), format: { kind: 'text', field: 'note' } },
      activeColumn(_),
    ],
    rows: async ({ ctx, url, req, _ }) => {
      const all = (await ctx.call(
        'account.listPaymentTerms',
        { includeArchived: true },
        url,
        req,
      )) as AnyRow[]
      return {
        rows: all,
        view: (row) => ({
          id: String(row.id),
          name: String(row.name),
          lines:
            linesOf(row)
              .map((line) => milestone(_, line))
              .join('; ') || '—',
          note: String(row.note ?? '—'),
          status: activeStatus(row),
        }),
        summary: [
          `${_('account_backend.term.summary.total')}: ${all.length}`,
          `${_('account_backend.term.summary.configured')}: ${all.filter((row) => linesOf(row).length).length}`,
          `${_('account_backend.term.summary.lines')}: ${all.reduce((sum, row) => sum + linesOf(row).length, 0)}`,
        ].join(' · '),
      }
    },
    open: () => ({ kind: 'record', record: TERM_KIND }),
    create: {
      needs: 'account.savePaymentTerm',
      href: (url) => recordModalCreateHref(url, { kind: TERM_KIND }),
    },
    // `?editLine={id}` named a milestone without its term. `?line=1` named no term at all, so it
    // shows the list to choose one from.
    moved: async ({ ctx, url, req }) => {
      const id = url.searchParams.get('editLine')
      if (!id) return movedForm(url, { path: TERMS_PATH, kind: TERM_KIND })
      const all = (await ctx.call(
        'account.listPaymentTerms',
        { includeArchived: true },
        url,
        req,
      )) as AnyRow[]
      const term = all.find((row) => linesOf(row).some((line) => String(line.id) === id))
      if (!term) return null
      const target = new URL(url)
      target.searchParams.delete('editLine')
      target.searchParams.set('dialog', 'line')
      target.searchParams.set('dialogId', id)
      return recordModalHref(target, { kind: TERM_KIND, id: String(term.id) })
    },
  }),
  [`${TERMS_PATH}/{id}/context`]: configurationContext({
    needs: 'account.listPaymentTerms',
    save: 'account.savePaymentTerm',
    words: ['account_backend.', 'account.error.'],
    find: async ({ ctx, url, req }, id) =>
      ((await ctx.call('account.listPaymentTerms', { includeArchived: true }, url, req)) as AnyRow[]).find(
        (row) => String(row.id) === id,
      ),
    values: (row) => ({
      name: String(row?.name ?? ''),
      note: String(row?.note ?? ''),
      active: row ? row.active !== false : true,
    }),
    choices: async ({ ctx, url, req }) => {
      const _ = ctx.translate(ctx.localeOf(url, req))
      return {
        value: optionsOf(_, 'paymentTermValue', PAYMENT_TERM_VALUES),
        delayType: optionsOf(_, 'paymentTermDelay', PAYMENT_TERM_DELAY_TYPES),
      }
    },
    lines: ({ ctx, url, req }, row) => {
      const _ = ctx.translate(ctx.localeOf(url, req))
      return linesOf(row).map((line) => ({
        id: String(line.id),
        cells: {
          value: lineValue(_, line),
          delay: lineDelay(_, line),
          days: String(line.nbDays ?? 0),
          dayOfMonth: String(line.daysNextMonth ?? '—'),
        },
        values: Object.fromEntries(
          ['value', 'valueAmount', 'delayType', 'nbDays', 'daysNextMonth', 'sequence'].map((key) => [
            key,
            String(line[key] ?? ''),
          ]),
        ),
      }))
    },
  }),
}
