import { createHash, randomUUID } from 'node:crypto'
import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { formatMoney } from '../../../../ui/index.ts'
import { inScope } from '../../../../ui/scope.ts'
import { postedGridRows } from '../../../backend/edit-grid.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { choices } from '../../../backend/screen.ts'
import type { PageData, PageField } from '../../components/page-data.ts'
import { accountingPageView } from '../../components/page-view.tsx'
import { accountingListRoutes } from '../../list-route.ts'
import { accountingClientPage, companyCurrency, forbidden, listReturn, requireFunction } from '../../page.ts'
import {
  accountLabel,
  type AnyRow,
  crossSite,
  rejection,
  type Rejection,
  succeeded,
} from '../../route-kit.ts'
import { openingBatchListSearch } from '../../search.ts'
import { openingLinesGrid } from './lines-grid.ts'
import { OPENING_PATH } from './paths.ts'

const STATE_TONES = {
  pending: 'neutral',
  validated: 'info',
  posted: 'positive',
  blocked: 'neutral',
} as const
const toneOf = (state: string) => STATE_TONES[state as keyof typeof STATE_TONES] ?? 'neutral'
const batchHref = (url: URL, id: unknown) => inScope(url, `${OPENING_PATH}/${encodeURIComponent(String(id))}`)

/** What was typed becomes one batch, its checksum naming the source it came from. */
const prepare = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1]) => {
  const form = await readForm(req)
  const _ = ctx.translate(ctx.localeOf(url, req))
  const rows = postedGridRows(form.lines)
  if (!rows) {
    const message = _('account_backend.opening.linesInvalid')
    return { rejected: { messages: [message], fields: { lines: message }, values: form } }
  }
  const lines = rows.map((row) => ({
    sourceKey: String(row.sourceKey ?? '').trim(),
    accountId: String(row.accountId ?? ''),
    description: String(row.description ?? '').trim(),
    debit: row.debit == null || row.debit === '' ? '0' : String(row.debit),
    credit: row.credit == null || row.credit === '' ? '0' : String(row.credit),
  }))
  const id = form.id || randomUUID()
  const sourceChecksum = createHash('sha256')
    .update(`${form.sourceName || 'manual'}\n${JSON.stringify(lines)}`)
    .digest('hex')
  const result = await ctx.call(
    'account.prepareOpeningBatch',
    {
      id,
      accountingDate: form.accountingDate,
      journalId: form.journalId,
      sourceChecksum,
      controlDebit: form.controlDebit,
      controlCredit: form.controlCredit,
      lines,
    },
    url,
    req,
  )
  return succeeded(result) ? { id } : { rejected: rejection(result, _, form) }
}

export const routes = {
  ...accountingListRoutes({
    path: OPENING_PATH,
    needs: 'account.listOpeningBatches',
    spec: openingBatchListSearch,
    marker: 'account-opening',
    words: {
      title: 'opening.title',
      empty: 'opening.empty',
      emptyHint: 'opening.emptyHint',
      create: 'opening.create',
    },
    columns: (_) => [
      {
        key: 'date',
        label: _('account_backend.field.accountingDate'),
        priority: 'primary',
        format: { kind: 'text', field: 'date' },
        sortKey: 'accountingDate',
      },
      {
        key: 'state',
        label: _('account_backend.field.state'),
        kind: 'status',
        format: {
          kind: 'status',
          field: 'state',
          tones: Object.fromEntries(
            Object.entries(STATE_TONES).map(([state, tone]) => [
              state,
              { label: _(`account_backend.wave1.state.${state}`), tone },
            ]),
          ),
        },
      },
      {
        key: 'lines',
        label: _('account_backend.opening.lines'),
        align: 'end',
        format: { kind: 'text', field: 'lines' },
      },
      {
        key: 'debit',
        label: _('account_backend.field.debit'),
        align: 'end',
        kind: 'currency',
        format: { kind: 'text', field: 'debit' },
      },
      {
        key: 'checksum',
        label: _('account_backend.opening.source'),
        format: { kind: 'text', field: 'checksum' },
      },
    ],
    rows: async ({ ctx, url, req, _ }) => {
      const rows = (await ctx.call('account.listOpeningBatches', {}, url, req)) as AnyRow[]
      return {
        rows,
        view: (row) => ({
          id: String(row.id),
          date: String(row.accountingDate),
          state: String(row.state),
          lines: String(row.lineCount ?? '—'),
          debit: formatMoney(_, row.controlDebit, row.currency),
          checksum: String(row.sourceChecksum).slice(0, 12),
        }),
        summary: `${_('account_backend.opening.summary')}: ${rows.length}`,
      }
    },
    open: (url) => ({
      kind: 'page',
      path: inScope(url, OPENING_PATH).replace(OPENING_PATH, `${OPENING_PATH}/{id}`),
    }),
    create: { needs: 'account.prepareOpeningBatch', href: (url) => inScope(url, `${OPENING_PATH}/new`) },
  }),
  [`${OPENING_PATH}/new`]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
      await requireFunction(ctx, 'account.prepareOpeningBatch', url, req)
      let rejected: Rejection | undefined
      if (req.method === 'POST') {
        if (crossSite(req)) return forbidden()
        const outcome = await prepare(ctx, url, req)
        if (outcome.id) return seeOther(batchHref(url, outcome.id))
        rejected = outcome.rejected
      }
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.opening.create',
        active: OPENING_PATH,
        view: accountingPageView,
        prepare: async (_) => {
          const [journals, accounts] = (await Promise.all([
            ctx.call('account.listJournals', {}, url, req),
            ctx.call('account.listAccounts', {}, url, req),
          ])) as [AnyRow[], AnyRow[]]
          const field = (name: string, rest: Omit<PageField, 'name'>): PageField => ({
            name,
            required: true,
            value: rejected?.values[name] ?? '',
            error: rejected?.fields[name],
            ...rest,
          })
          return {
            title: _('account_backend.opening.create'),
            back: inScope(url, OPENING_PATH),
            blocks: [
              {
                kind: 'form',
                title: _('account_backend.opening.control'),
                description: _('account_backend.opening.emptyHint'),
                form: {
                  id: 'opening-balance-form',
                  action: inScope(url, `${OPENING_PATH}/new`),
                  method: 'post',
                  submit: _('account_backend.opening.validate'),
                  guard: rejected ? 'draft' : true,
                  errors: rejected?.messages,
                  // The batch is named once, so sending the form again cannot import it twice.
                  hidden: { id: rejected?.values.id || randomUUID() },
                  fields: [
                    field('sourceName', { label: _('account_backend.opening.sourceName') }),
                    field('accountingDate', {
                      label: _('account_backend.field.accountingDate'),
                      type: 'date',
                    }),
                    field('journalId', {
                      label: _('account_backend.field.journalId'),
                      type: 'select',
                      options: choices(
                        journals.filter((row) => row.type === 'general'),
                        true,
                      ),
                    }),
                    ...(['controlDebit', 'controlCredit'] as const).map((name) =>
                      field(name, {
                        label: _(`account_backend.opening.${name}`),
                        type: 'decimal',
                        step: '0.01',
                      }),
                    ),
                    {
                      name: 'lines',
                      label: _('account_backend.opening.sourceLines'),
                      span: 'full',
                      help: _('account_backend.opening.linesHint'),
                      error: rejected?.fields.lines,
                      markup: await openingLinesGrid(ctx, url, req, _, accounts, rejected?.values.lines),
                    },
                  ],
                },
              },
            ],
          }
        },
      })
    },
  [`${OPENING_PATH}/{id}`]:
    (ctx: ServeContext): Route =>
    async (url, req, params) => {
      if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
      await requireFunction(ctx, 'account.getOpeningBatch', url, req)
      const back = listReturn(url, OPENING_PATH, params.id)
      const here = back.keep(batchHref(url, params.id))
      let errors: string[] | undefined
      if (req.method === 'POST') {
        if (crossSite(req)) return forbidden()
        const form = await readForm(req)
        const result = await ctx.call('account.postOpeningBatch', { id: params.id }, url, req)
        if (succeeded(result)) return seeOther(here)
        errors = rejection(result, ctx.translate(ctx.localeOf(url, req)), form).messages
      }
      const [{ batch, lines }, accounts, currency, posts, opensEntry] = (await Promise.all([
        ctx.call('account.getOpeningBatch', { id: params.id }, url, req),
        ctx.call('account.listAccounts', {}, url, req),
        companyCurrency(ctx, url, req),
        ctx.allows('account.postOpeningBatch', url, req),
        ctx.allows('account.getMove', url, req),
      ])) as [{ batch: AnyRow | null; lines: AnyRow[] }, AnyRow[], unknown, boolean, boolean]
      if (!batch) return text('Not found', { status: 404 })
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.opening.batch',
        active: OPENING_PATH,
        view: accountingPageView,
        prepare: (_) => {
          const money = (value: unknown) => formatMoney(_, value, currency)
          const postable = posts && batch.state === 'validated'
          const asked = postable && (Boolean(errors) || url.searchParams.get('dialog') === 'post')
          return {
            title: `${_('account_backend.opening.batch')} ${String(batch.accountingDate)}`,
            back: back.href,
            status: {
              label: _(`account_backend.wave1.state.${String(batch.state)}`),
              tone: toneOf(String(batch.state)),
            },
            actions: [
              ...(postable
                ? [
                    {
                      label: _('account_backend.opening.post'),
                      href: back.keep(inScope(url, `${here.split('?')[0]}?dialog=post`)),
                      variant: 'primary' as const,
                    },
                  ]
                : []),
              ...(batch.moveId && opensEntry
                ? [
                    {
                      label: _('account_backend.opening.openEntry'),
                      href: inScope(
                        url,
                        `/admin/accounting/entries/${encodeURIComponent(String(batch.moveId))}`,
                      ),
                    },
                  ]
                : []),
            ],
            blocks: [
              ...(errors && !asked
                ? [
                    {
                      kind: 'notice' as const,
                      tone: 'danger' as const,
                      title: _('account_backend.opening.post'),
                      message: errors.join(' · '),
                    },
                  ]
                : []),
              {
                kind: 'totals',
                items: [
                  { id: 'lines', label: _('account_backend.opening.lines'), value: String(lines.length) },
                  {
                    id: 'debit',
                    label: _('account_backend.field.debit'),
                    value: money(batch.controlDebit),
                  },
                  {
                    id: 'credit',
                    label: _('account_backend.field.credit'),
                    value: money(batch.controlCredit),
                  },
                ],
              },
              {
                kind: 'table',
                id: 'opening-lines',
                title: _('account_backend.opening.control'),
                description: `${_('account_backend.opening.source')}: ${String(batch.sourceChecksum)}`,
                columns: [
                  { key: 'sequence', label: '#', kind: 'number' },
                  {
                    key: 'account',
                    label: _('account_backend.field.accountId'),
                    priority: 'primary',
                    wide: true,
                  },
                  { key: 'partner', label: _('account_backend.field.partnerId') },
                  { key: 'label', label: _('account_backend.field.name'), wide: true },
                  { key: 'debit', label: _('account_backend.field.debit'), kind: 'currency' },
                  { key: 'credit', label: _('account_backend.field.credit'), kind: 'currency' },
                ],
                rows: lines.map((row) => ({
                  id: String(row.id),
                  cells: {
                    sequence: String(row.sequence),
                    account: accountLabel(_, accounts, row.accountId),
                    partner: String(row.partnerId ?? '—'),
                    label: String(row.description ?? ''),
                    debit: money(row.debit),
                    credit: money(row.credit),
                  },
                })),
                empty: {
                  title: _('account_backend.opening.noLines'),
                  message: _('account_backend.opening.noLinesHint'),
                },
              },
            ],
            confirm: asked
              ? {
                  id: 'opening-post',
                  title: _('account_backend.opening.post'),
                  message: _('account_backend.opening.postHint'),
                  closeHref: here,
                  closeLabel: _('account_backend.action.cancelEdit'),
                  submit: _('account_backend.opening.post'),
                  action: here,
                  hidden: { action: 'post' },
                  errors,
                }
              : undefined,
          }
        },
      })
    },
}
