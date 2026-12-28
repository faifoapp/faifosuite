import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { renderToStaticString, html } from '@faifoapp/ketjs-view'
import type { RecordContextEnvelope } from '../../../ui/client/record-runtime.tsx'
import { formatMoney } from '../../../ui/index.ts'
import { formIssueMessages } from '../../backend/forms.ts'
import { optionalRead } from '../../backend/optional-read.ts'
import { selectionLabel, type AnyRow, type Req } from '../../backend/screen.ts'
import { USER_RECORD_LABELS } from '../../user/modal-labels.ts'
import { ORDERS_PATH, posRecordHref } from '../navigation.ts'
import type { PosField, PosLang } from './fields.tsx'
import type { PosOrderRow } from './orders-table.tsx'

export const posLang = (_: Translator): PosLang => (_.locale === 'en' ? 'en' : 'vi')

/** A stable POS code in the reader's language; the code itself survives as data. */
export const labelOf = (_: Translator, group: string, value: unknown): string =>
  selectionLabel(_, 'pos_backend', group, value)

/** The page a context read belongs to: the same URL without its last step. */
export const pageUrlOf = (url: URL): URL => {
  const page = new URL(url)
  page.pathname = page.pathname.replace(/\/context$/u, '')
  return page
}

/** Another module's list fills names and choices only, so a role without it reads them as absent. */
export const listOf = (
  ctx: ServeContext,
  url: URL,
  req: Req,
  fn: string,
  input: Record<string, unknown> = {},
): Promise<AnyRow[]> => optionalRead<AnyRow[]>(ctx, fn, input, url, req, [])

export const namesOf = (rows: readonly AnyRow[]): Map<string, string> =>
  new Map(rows.map((row) => [String(row.id), String(row.name ?? row.code ?? row.id)]))

/** The names of the customers some orders belong to, read by id rather than as the whole directory. */
export const customerNames = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  orders: readonly AnyRow[],
): Promise<Map<string, string>> => {
  const ids = [...new Set(orders.flatMap((row) => (row.partnerId ? [String(row.partnerId)] : [])))]
  return ids.length ? namesOf(await listOf(ctx, url, req, 'partner.listPartners', { ids })) : new Map()
}

export const orderRows = (
  _: Translator,
  orders: readonly AnyRow[],
  names: ReadonlyMap<string, string>,
  page: URL,
): PosOrderRow[] =>
  orders.map((row) => ({
    id: String(row.id),
    href: posRecordHref(ORDERS_PATH, row.id, page),
    reference: String(row.posReference),
    customer: names.get(String(row.partnerId)) ?? '—',
    state: String(row.state),
    stateLabel: labelOf(_, 'orderState', row.state),
    total: formatMoney(_, row.amountTotal, row.currency),
  }))

/** TT99 C22: who the invoice is issued to, or the customer's own marking. */
export const invoiceToField = (_: Translator, value: unknown): PosField => ({
  name: 'invoiceTo',
  label: _('pos_backend.field.invoiceTo'),
  kind: 'choice',
  value: value === true ? 'organisation' : value === false ? 'person' : '',
  options: [
    { value: '', label: _('pos_backend.invoiceTo.default') },
    { value: 'organisation', label: _('pos_backend.invoiceTo.organisation') },
    { value: 'person', label: _('pos_backend.invoiceTo.person') },
  ],
  help: _('pos_backend.field.invoiceToHelp'),
})

/** A record context with the words its page and its refusals are written in. */
export const posEnvelope = async <Data>(
  ctx: ServeContext,
  url: URL,
  req: Req,
  data: Data,
): Promise<RecordContextEnvelope<Data>> => {
  const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
  const manifest = await ctx.live(req)
  return {
    data,
    messages: {
      ...USER_RECORD_LABELS[lang],
      ...formIssueMessages(manifest, lang),
      ...Object.fromEntries(
        Object.entries(manifest.messages?.[lang] ?? {}).filter((entry): entry is [string, string] => {
          const [key, words] = entry
          return (
            typeof words === 'string' &&
            (/^pos_backend\.(?:action|field|confirm|section|lines|payments|buyer|close|locked|orders)\./u.test(
              key,
            ) ||
              key.startsWith('backend.relation.') ||
              key === 'pos_backend.refusal.paymentLocked')
          )
        }),
      ),
    },
  }
}

/**
 * Server content as markup for a record's data. The record puts it back as one trusted hole, which ends at the
 * first hydration marker, so the markup carries none of its own.
 */
export const markupOf = (value: unknown): string =>
  value === undefined || value === '' ? '' : renderToStaticString(html`${value}`)

export type PosRoute = (ctx: ServeContext) => Route
