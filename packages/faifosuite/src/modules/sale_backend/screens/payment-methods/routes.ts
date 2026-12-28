import { json, text, withHeaders } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext } from '@faifoapp/ketjs'
import { JOURNALS_PATH } from '../../../account_backend/screens/journals/paths.ts'
import { inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { viewerMenu } from '../../../backend/viewer-menu.ts'
import { FORMER_PAYMENT_METHOD_PATH, PAYMENT_METHOD_PATH, PAYMENT_METHODS } from './paths.ts'
import { paymentMethodsPageView } from './page.tsx'
import type { PaymentMethodModalData, PaymentMethodRow } from './types.ts'

const str = (value: unknown) => String(value ?? '')

const list =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('sale.listPaymentMethods', url, req))) return text('Forbidden', { status: 403 })
    const edit = await ctx.allows('sale.savePaymentMethod', url, req)
    const rows = (await ctx.call(
      edit ? 'sale.listPaymentMethodSetup' : 'sale.listPaymentMethods',
      {},
      url,
      req,
    )) as PaymentMethodRow[]
    // Accounting's screen: its app is lit for whoever sets the methods up and has that app.
    const accounting = edit && (await viewerMenu(ctx, url, req)).some((node) => node.id === 'accounting')
    return adminClientPage(ctx, url, req, {
      ...(accounting ? { app: 'accounting' } : {}),
      title: 'sale_backend.paymentMethod.title',
      view: paymentMethodsPageView,
      prepare: () => ({ href: url.href, rows, edit }),
    })
  }

const context =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const edit = await ctx.allows('sale.savePaymentMethod', url, req)
    if (!edit || !(await ctx.allows('sale.listPaymentMethods', url, req)))
      return text('Forbidden', { status: 403 })
    const method = (PAYMENT_METHODS as readonly string[]).includes(params.id!) ? params.id! : null
    const current = method
      ? ((await ctx.call('sale.listPaymentMethodSetup', {}, url, req)) as PaymentMethodRow[]).find(
          (row) => row.id === method,
        )
      : undefined
    if (!method || !current) return text('Not found', { status: 404 })
    const [journals, accounts] = (await Promise.all([
      ctx.call('account.listJournals', {}, url, req),
      ctx.call('account.listAccounts', {}, url, req),
    ])) as [Row[], Row[]]
    const accountName = (id: unknown) => {
      const account = accounts.find((row) => row.id === id)
      return account ? `${str(account.code)} · ${str(account.name)}` : ''
    }
    const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
    const manifest = await ctx.live(req)
    // The way to change the account is on the journal: offered where the journals screen is composed,
    // to whoever may save a journal.
    const editsJournals =
      !!manifest.menus?.['accounting.journals'] && (await ctx.allows('account.saveJournal', url, req))
    const data: PaymentMethodModalData = {
      lang,
      record: {
        method,
        journalId: str(current.journalId),
        accountName: str(current.accountName),
        revisionId: str(current.revisionId),
      },
      permissions: { edit },
      journalsHref: editsJournals ? inScope(url, JOURNALS_PATH) : '',
      choices: {
        journals: journals
          .filter(
            (row) => row.active !== false && ['bank', 'cash'].includes(str(row.type)) && row.defaultAccountId,
          )
          .map((row) => ({
            id: str(row.id),
            label: `${str(row.name)} (${str(row.code)})`,
            accountName: accountName(row.defaultAccountId),
          })),
      },
    }
    return json({
      data,
      messages: Object.fromEntries(
        Object.entries(manifest.messages?.[lang] ?? {}).filter(
          ([key]) =>
            key.startsWith('sale_backend.paymentMethod.') ||
            key.startsWith('sale.error.paymentMethod.') ||
            key.startsWith('recordModal.') ||
            key.startsWith('backend.validation.'),
        ),
      ),
    })
  }

const former = (): Route => async (url, req) => {
  if (req.method !== 'GET') return text('GET', { status: 405 })
  return withHeaders(text('', { status: 302 }), { location: `${PAYMENT_METHOD_PATH}${url.search}` })
}

export const paymentMethodRoutes = {
  [FORMER_PAYMENT_METHOD_PATH]: former,
  [PAYMENT_METHOD_PATH]: list,
  [`${PAYMENT_METHOD_PATH}/{id}/context`]: context,
}
