import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import { formatMoney } from '../../../../ui/index.ts'
import { inScope, scopeFields } from '../../../../ui/scope.ts'
import { FOLLOW_UP_CHANNELS, FOLLOW_UP_STATES } from '../../../account/follow-ups.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { jointFor } from '../../../backend/screen.ts'
import type { PageBlock, PageData, PageField } from '../../components/page-data.ts'
import { accountingPageView } from '../../components/page-view.tsx'
import { followUpListSearch } from '../../follow-up-search.ts'
import { accountingListRoutes } from '../../list-route.ts'
import { accountingClientPage, forbidden, listReturn, requireFunction } from '../../page.ts'
import { type AnyRow, crossSite, rejection, type Rejection, succeeded } from '../../route-kit.ts'
import { FOLLOW_UPS_PATH } from './paths.ts'

const NEEDS = 'account.customerFollowUps'
type Customer = {
  id: string
  partnerName: string
  case: AnyRow | null
  invoices: AnyRow[]
  total: string
  currency: string
  today: string
}
const TONES = { open: 'neutral', promised: 'info', disputed: 'warning', paid: 'positive' } as const
/** What the form may leave empty; an empty one is not sent. */
const OPTIONAL = ['promiseDate', 'promiseAmount', 'disputeReason', 'nextActionDate'] as const

/** What the follow-up form shows: the values just refused, else what the case holds. */
const valuesOf = (customer: Customer, rejected: Rejection | undefined): Record<string, string> => {
  if (rejected) return rejected.values
  const held = customer.case
  const snapshot = held?.snapshot as AnyRow | undefined
  return {
    state: String(held?.state ?? 'open'),
    channel: String(snapshot?.channel ?? 'phone'),
    notes: String(snapshot?.notes ?? ''),
    promiseDate: String(held?.promiseDate ?? ''),
    promiseAmount: String(held?.promiseAmount ?? ''),
    disputeReason: String(held?.disputeReason ?? ''),
    nextActionDate: String(held?.nextActionAt ?? '').slice(0, 10),
  }
}

export const routes = {
  ...accountingListRoutes({
    path: FOLLOW_UPS_PATH,
    needs: NEEDS,
    spec: followUpListSearch,
    marker: 'account-follow-ups',
    words: { title: 'follow.title', empty: 'follow.empty', emptyHint: 'follow.emptyHint' },
    columns: (_) => [
      {
        key: 'partnerName',
        label: _('account_backend.follow.customer'),
        priority: 'primary',
        width: 'wide',
        format: { kind: 'text', field: 'partnerName' },
        sortKey: 'partnerName',
      },
      {
        key: 'invoiceCount',
        label: _('account_backend.follow.invoices'),
        align: 'end',
        format: { kind: 'number', field: 'invoiceCount' },
      },
      {
        key: 'amount',
        label: _('account_backend.follow.total'),
        align: 'end',
        kind: 'currency',
        format: { kind: 'text', field: 'amount' },
      },
      {
        key: 'state',
        label: _('account_backend.follow.state'),
        kind: 'status',
        format: {
          kind: 'status',
          field: 'state',
          tones: Object.fromEntries(
            Object.entries(TONES).map(([state, tone]) => [
              state,
              { label: _(`account_backend.follow.${state}`), tone },
            ]),
          ),
        },
      },
      {
        key: 'nextActionDate',
        label: _('account_backend.follow.next'),
        format: { kind: 'text', field: 'next' },
        sortKey: 'nextActionDate',
      },
    ],
    rows: async ({ ctx, url, req, _ }) => {
      const customers = (await ctx.call(NEEDS, {}, url, req)) as Customer[]
      return {
        rows: customers.map((row) => ({
          id: row.id,
          partnerName: row.partnerName,
          invoiceCount: row.invoices.length,
          amount: formatMoney(_, row.total, row.currency),
          state: String(row.case?.state ?? 'open'),
          nextActionDate: String(row.case?.nextActionAt ?? '').slice(0, 10),
        })),
        view: (row) => ({
          id: String(row.id),
          partnerName: String(row.partnerName),
          invoiceCount: Number(row.invoiceCount),
          amount: String(row.amount),
          state: String(row.state),
          next: String(row.nextActionDate) || '—',
        }),
      }
    },
    open: (url) => ({
      kind: 'page',
      path: inScope(url, FOLLOW_UPS_PATH).replace(FOLLOW_UPS_PATH, `${FOLLOW_UPS_PATH}/{id}`),
    }),
  }),
  [`${FOLLOW_UPS_PATH}/{id}`]:
    (ctx: ServeContext): Route =>
    async (url, req, params) => {
      if (req.method !== 'GET' && req.method !== 'POST') return text('GET, POST', { status: 405 })
      await requireFunction(ctx, NEEDS, url, req)
      const read = async () => ((await ctx.call(NEEDS, { partnerId: params.id }, url, req)) as Customer[])[0]
      let customer = await read()
      if (!customer) return text('Not found', { status: 404 })
      const path = `${FOLLOW_UPS_PATH}/${encodeURIComponent(params.id!)}`
      const back = listReturn(url, FOLLOW_UPS_PATH, params.id)
      const at = (extra: Record<string, string> = {}) => {
        const target = new URL(back.keep(inScope(url, path)), url)
        for (const [key, value] of Object.entries(extra)) target.searchParams.set(key, value)
        return `${target.pathname}${target.search}`
      }
      const saves = await ctx.allows('account.saveCustomerFollowUp', url, req)
      let rejected: Rejection | undefined
      if (req.method === 'POST') {
        if (!saves || crossSite(req)) return forbidden()
        const form = await readForm(req)
        const result = await ctx.call(
          'account.saveCustomerFollowUp',
          {
            partnerId: params.id,
            state: form.state,
            channel: form.channel,
            notes: form.notes,
            ...Object.fromEntries(OPTIONAL.filter((name) => form[name]).map((name) => [name, form[name]])),
          },
          url,
          req,
        )
        if (succeeded(result)) return seeOther(at({ saved: '1' }))
        rejected = rejection(result, ctx.translate(ctx.localeOf(url, req)), form)
        customer = (await read()) ?? customer
      }
      const shown = customer
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.follow.title',
        active: FOLLOW_UPS_PATH,
        view: accountingPageView,
        prepare: async (_) => {
          const t = (key: string) => _(`account_backend.follow.${key}`)
          const money = (value: unknown) => formatMoney(_, value, shown.currency)
          const [mayOpenInvoice, payment] = await Promise.all([
            ctx.allows('account.getMove', url, req),
            jointFor(ctx, url, req, 'account_backend:follow-up.payment', {
              resModel: 'account.FollowUpCase',
              resId: shown.id,
              lang: _.locale,
            }),
          ])
          const values = valuesOf(shown, rejected)
          const snapshot = shown.case?.snapshot as AnyRow | undefined
          const asked = url.searchParams.get('previewChannel') ?? String(snapshot?.channel ?? 'phone')
          const channel = FOLLOW_UP_CHANNELS.find((name) => name === asked) ?? 'phone'
          const options = (names: readonly string[]) => names.map((value) => ({ value, label: t(value) }))
          const fields: PageField[] = (
            [
              { name: 'state', label: t('state'), type: 'select', options: options(FOLLOW_UP_STATES) },
              { name: 'channel', label: t('channel'), type: 'select', options: options(FOLLOW_UP_CHANNELS) },
              { name: 'promiseDate', label: t('promiseDate'), type: 'date' },
              { name: 'promiseAmount', label: `${t('promiseAmount')} (${shown.currency})`, type: 'decimal' },
              { name: 'nextActionDate', label: t('next'), type: 'date' },
              { name: 'disputeReason', label: t('disputeReason'), type: 'textarea', span: 'full' },
              { name: 'notes', label: t('notes'), type: 'textarea', span: 'full' },
            ] satisfies PageField[]
          ).map((field) => ({
            ...field,
            value: values[field.name] ?? '',
            error: rejected?.fields[field.name],
          }))
          const blocks: PageBlock[] = []
          if (req.method === 'GET' && url.searchParams.has('saved'))
            blocks.push({ kind: 'notice', tone: 'positive', title: t('saved'), message: '' })
          blocks.push(
            {
              kind: 'table',
              id: 'follow-up-invoices',
              title: t('invoices'),
              description: `${t('asOf')} ${shown.today} · ${t('total')}: ${money(shown.total)}`,
              columns: [
                { key: 'name', label: t('invoice'), priority: 'primary', wide: true },
                { key: 'dueDate', label: t('due') },
                { key: 'amount', label: t('remaining'), kind: 'currency' },
              ],
              rows: shown.invoices.map((row) => ({
                id: String(row.id),
                href: mayOpenInvoice
                  ? inScope(url, `/admin/accounting/customer-invoices/${encodeURIComponent(String(row.id))}`)
                  : undefined,
                cells: { name: String(row.name), dueDate: String(row.dueDate), amount: money(row.amount) },
              })),
              empty: { title: t('settled'), message: t('settledHint') },
            },
            saves
              ? {
                  kind: 'form',
                  title: t('result'),
                  form: {
                    id: 'follow-up-form',
                    action: at(),
                    method: 'post',
                    submit: t('save'),
                    guard: true,
                    errors: rejected?.messages,
                    fields,
                  },
                }
              : {
                  kind: 'details',
                  title: t('result'),
                  items: fields.map((field) => ({
                    id: field.name,
                    label: field.label,
                    value:
                      field.name === 'state' || field.name === 'channel'
                        ? t(values[field.name]!)
                        : values[field.name] || '—',
                  })),
                },
            {
              kind: 'form',
              title: t('preview'),
              description: t('previewOnly'),
              form: {
                id: 'follow-up-preview-form',
                action: path,
                method: 'get',
                submit: t('preview'),
                hidden: { ...scopeFields(url), ...(back.returnTo ? { returnTo: back.returnTo } : {}) },
                fields: [
                  {
                    name: 'previewChannel',
                    label: t('channel'),
                    type: 'select',
                    value: channel,
                    options: options(FOLLOW_UP_CHANNELS),
                  },
                ],
              },
            },
            {
              kind: 'markup',
              title: t(channel),
              lines: [
                `${t(`${channel}Intro`)} ${shown.partnerName}. ${t('total')}: ${money(shown.total)}.`,
                ...shown.invoices.map(
                  (invoice) =>
                    `${String(invoice.name)} · ${t('due')}: ${String(invoice.dueDate)} · ${money(invoice.amount)}`,
                ),
                ...(channel === 'internal' && snapshot?.notes ? [String(snapshot.notes)] : []),
              ],
              markup: renderToString(html`${payment}`),
            },
          )
          return {
            title: shown.partnerName,
            back: back.href,
            status: {
              label: t(String(shown.case?.state ?? 'open')),
              tone: TONES[String(shown.case?.state ?? 'open') as keyof typeof TONES] ?? 'neutral',
            },
            blocks,
          }
        },
      })
    },
}
