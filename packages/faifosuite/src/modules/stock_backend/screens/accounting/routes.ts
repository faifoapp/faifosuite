import { text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { formRefusal, readForm, seeOther } from '../../../backend/forms.ts'
import { relationControl, relationLabels } from '../../../backend/relation-select.ts'
import type { Req } from '../../../backend/screen.ts'
import { markupOf } from '../page-route.ts'
import { accountingPageView } from './page.tsx'
import { ACCOUNTING_FIELDS, ACCOUNTING_PATH, accountingForm } from './shared.ts'
import { inScope } from '../../../../ui/scope.ts'

/** The pickers of the form: its journal among the general ones, the rest among the active accounts. */
const pickers = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  {
    values,
    errors,
    action,
    ...state
  }: {
    values: Row
    errors?: Record<string, string>
    action: string
    accounting: boolean
    editable: boolean
  },
) => {
  const _ = ctx.translate(ctx.localeOf(url, req))
  const read = async (fn: string, input: Row) =>
    state.accounting && (await ctx.allows(fn, url, req))
      ? ((await ctx.call(fn, input, url, req)) as Row[]).filter((row) => row.active !== false)
      : []
  const [accounts, journals] = await Promise.all([
    read('account.listAccounts', {}),
    read('account.listJournals', { type: 'general' }),
  ])
  const general = journals.filter((row) => row.type === 'general')
  // RecordForm names each field after the form action; the picker's trigger and error link must match it.
  const fieldId = (name: string) => `field-${action}-${name}`.replace(/[^a-zA-Z0-9_-]/g, '-')
  return Promise.all(
    ACCOUNTING_FIELDS.map(async (name) => {
      const label = _(`stock_backend.accounting.${name}`)
      const error = errors?.[name] ?? null
      const control = await relationControl(ctx, url, req, `stock-accounting-${name}`, {
        name,
        ariaLabel: label,
        triggerId: fieldId(name),
        invalid: Boolean(error),
        describedBy: error ? `${fieldId(name)}-error` : null,
        value: values[name] == null ? '' : String(values[name]),
        disabled: !state.editable,
        options: [
          { value: '', label: '—' },
          ...(name === 'journalId' ? general : accounts).map((row) => ({
            value: String(row.id),
            label: `${row.code} · ${row.name}`,
          })),
        ],
        labels: relationLabels(_, label),
      })
      return { name, error, control: markupOf(control) }
    }),
  )
}

const accounting =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (!['GET', 'POST'].includes(req.method ?? 'GET')) return text('GET or POST', { status: 405 })
    if (!(await ctx.allows('stock.getAccountingSetting', url, req))) return text('Forbidden', { status: 403 })
    let values: Row = (await ctx.call('stock.getAccountingSetting', {}, url, req)) as Row
    let errors: Record<string, string> | undefined
    let refusal: string[] | undefined
    if (req.method === 'POST') {
      if (
        req.headers['sec-fetch-site'] === 'cross-site' ||
        !(await ctx.allows('stock.saveAccountingSetting', url, req))
      )
        return text('Forbidden', { status: 403 })
      const form = formRefusal(ctx.translate(ctx.localeOf(url, req))).check(
        accountingForm,
        await readForm(req),
      )
      const input = Object.fromEntries(ACCOUNTING_FIELDS.map((field) => [field, form?.[field] || null]))
      const result = (await ctx.call('stock.saveAccountingSetting', input, url, req)) as Row
      if (result.ok) return seeOther(inScope(url, `${ACCOUNTING_PATH}?saved=1`))
      const _ = ctx.translate(ctx.localeOf(url, req))
      values = { ...values, ...input }
      errors = {}
      refusal = []
      for (const issue of (result.errors ?? []) as Row[]) {
        const message = issue.messageKey ? _(String(issue.messageKey)) : String(issue.message ?? '')
        if (issue.field) errors[String(issue.field)] = message
        else refusal.push(message)
      }
    }
    const accounting = Boolean(values.accounting)
    const editable = await ctx.allows('stock.saveAccountingSetting', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'stock_backend.accounting.title',
      ...(errors ? { status: 422 } : {}),
      words: ['stock_backend.accounting.', 'stock_backend.action.', 'stock_backend.error.'],
      view: accountingPageView,
      prepare: async () => {
        const action = inScope(url, ACCOUNTING_PATH)
        return {
          action,
          editable,
          accounting,
          fields: await pickers(ctx, url, req, { values, errors, action, accounting, editable }),
          saved: req.method === 'GET' && url.searchParams.get('saved') === '1',
          errors: refusal,
        }
      },
    })
  }

export const accountingRoutes = { [ACCOUNTING_PATH]: accounting }
