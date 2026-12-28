import { randomUUID } from 'node:crypto'
import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { formatMoney } from '../../../../ui/index.ts'
import { inScope, scopeFields } from '../../../../ui/scope.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { relationLabels } from '../../../backend/relation-select.ts'
import { choices, optional, timezoneOf } from '../../../backend/screen.ts'
import type { PageBlock, PageData, PageField } from '../../components/page-data.ts'
import { accountingPageView } from '../../components/page-view.tsx'
import { accountingClientPage, companyCurrency, forbidden, requireFunction } from '../../page.ts'
import { type AnyRow, crossSite, rejection, type Rejection, succeeded } from '../../route-kit.ts'

export const NETTINGS_PATH = '/admin/accounting/nettings'

type Plan = {
  receivables: AnyRow[]
  payables: AnyRow[]
  receivable: string
  payable: string
  available: string
  amount: string
}

/**
 * Netting reads like the decision it is: pick the partner, see what each side still holds and how
 * the amount would spread over it due first, then post. The plan is read again when posting, so
 * what is shown is a preview, never a promise.
 */
export const routes = {
  [NETTINGS_PATH]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
      await requireFunction(ctx, 'account.postNetting', url, req)
      const say = ctx.translate(ctx.localeOf(url, req))
      let rejected: Rejection | undefined
      if (req.method === 'POST') {
        if (crossSite(req)) return forbidden()
        const form = await readForm(req)
        if (form.action !== 'post') return text('invalid action', { status: 400 })
        const id = form.id || randomUUID()
        const result = await ctx.call(
          'account.postNetting',
          {
            id,
            partnerId: form.partnerId ?? '',
            ...optional(form, 'journalId'),
            ...optional(form, 'amount'),
            ...optional(form, 'accountingDate'),
          },
          url,
          req,
        )
        // The netting is an entry of its own: the user lands on it, and reverses it from there.
        if (succeeded(result))
          return seeOther(inScope(url, `/admin/accounting/entries/${encodeURIComponent(id)}`))
        rejected = rejection(result, say, form)
      }
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.netting.title',
        view: accountingPageView,
        prepare: async (_) => {
          const word = (key: string, params?: Record<string, string>) =>
            _(`account_backend.netting.${key}`, params)
          const asked = (name: string) => rejected?.values[name] ?? url.searchParams.get(name) ?? ''
          const values = { amount: asked('amount') }
          const [partners, currency, journals] = await Promise.all([
            ctx.call('account.listNettablePartners', {}, url, req) as Promise<AnyRow[]>,
            companyCurrency(ctx, url, req),
            ctx.call('account.listJournals', {}, url, req) as Promise<AnyRow[]>,
          ])
          // Partners still open on both sides; nothing to net without one.
          if (!partners.length)
            return {
              title: word('title'),
              blocks: [{ kind: 'notice', tone: 'info', title: word('empty'), message: word('emptyHint') }],
            }
          // A company keeps several general journals (stock, closing, other); the accountant picks the
          // one nettings belong to rather than the screen guessing. A single one is preselected.
          const general = journals.filter((row) => row.type === 'general' && row.active !== false)
          const journalId = general.some((row) => row.id === asked('journalId'))
            ? asked('journalId')
            : general.length === 1
              ? String(general[0]!.id)
              : ''
          const partnerId = partners.some((row) => row.id === asked('partnerId')) ? asked('partnerId') : ''
          const preview = partnerId
            ? ((await ctx.call(
                'account.previewNetting',
                { partnerId, ...optional(values, 'amount') },
                url,
                req,
              )) as AnyRow)
            : null
          const plan = preview && succeeded(preview) ? (preview as unknown as Plan) : null
          const refusal = rejected ?? (preview && !plan ? rejection(preview, _, values) : undefined)
          const accountingDate =
            asked('accountingDate') ||
            new Intl.DateTimeFormat('en-CA', { timeZone: await timezoneOf(ctx, url, req) }).format(new Date())
          const money = (value: unknown) => formatMoney(_, value, currency)
          const field = (key: string) => _(`account_backend.field.${key}`)
          const error = (key: string) => refusal?.fields[key] ?? null
          const fields: PageField[] = [
            {
              name: 'partnerId',
              label: field('partnerId'),
              required: true,
              error: error('partnerId'),
              relation: {
                name: 'partnerId',
                ariaLabel: field('partnerId'),
                value: partnerId,
                required: true,
                options: partners.map((row) => ({ value: String(row.id), label: String(row.name) })),
                labels: relationLabels(_, _('account_backend.relation.partners')),
              },
            },
            {
              name: 'journalId',
              label: field('journalId'),
              type: 'select',
              required: true,
              value: journalId,
              options: choices(general, true),
              error: error('journalId'),
            },
            {
              name: 'accountingDate',
              label: field('accountingDate'),
              type: 'date',
              required: true,
              value: accountingDate,
              error: error('accountingDate'),
            },
            {
              name: 'amount',
              label: word('amount'),
              type: 'decimal',
              value: values.amount,
              help: word('amountHint'),
              error: error('amount'),
            },
          ]
          const documents = (id: 'receivables' | 'payables', rows: AnyRow[], open: string): PageBlock => ({
            kind: 'table',
            id: `netting-${id}`,
            title: word(id),
            description: `${word('open')}: ${money(open)}`,
            columns: [
              { key: 'document', label: word('document'), priority: 'primary' },
              { key: 'due', label: word('due'), kind: 'date' },
              { key: 'open', label: word('open'), kind: 'currency' },
              { key: 'applied', label: word('applied'), kind: 'currency' },
            ],
            rows: rows.map((row) => ({
              id: String(row.lineId),
              cells: {
                document: String(row.name),
                due: String(row.dueDate),
                open: money(row.open),
                applied: money(row.applied),
              },
            })),
            empty: { title: word('empty'), message: word('emptyHint') },
          })
          const blocks: PageBlock[] = [
            {
              kind: 'form',
              title: word('choose'),
              form: {
                id: 'netting-preview',
                action: NETTINGS_PATH,
                method: 'get',
                submit: word('preview'),
                hidden: scopeFields(url),
                fields,
                errors: refusal?.messages,
              },
            },
          ]
          if (plan) {
            blocks.push(
              documents('receivables', plan.receivables, plan.receivable),
              documents('payables', plan.payables, plan.payable),
            )
            if (plan.amount !== '0')
              blocks.push(
                journalId
                  ? {
                      kind: 'form',
                      title: word('post'),
                      description: word('postHint', {
                        amount: money(plan.amount),
                        available: money(plan.available),
                      }),
                      form: {
                        id: 'netting-post',
                        action: inScope(url, NETTINGS_PATH),
                        method: 'post',
                        submit: word('post'),
                        fields: [],
                        hidden: {
                          action: 'post',
                          id: rejected?.values.id || randomUUID(),
                          partnerId,
                          journalId,
                          accountingDate,
                          amount: plan.amount,
                        },
                      },
                    }
                  : // The plan is there but no journal is chosen yet: say what is missing.
                    { kind: 'notice', tone: 'info', title: word('post'), message: word('chooseJournal') },
              )
          }
          return { title: word('title'), blocks }
        },
      })
    },
}
