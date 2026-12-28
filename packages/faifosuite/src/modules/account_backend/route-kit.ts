import type { FormField, Frame } from '../../ui/index.ts'
import { inScope } from '../../ui/scope.ts'
import { readForm } from '../backend/forms.ts'
import { PAGE_SIZE, pageOf, pager } from '../backend/paging.ts'
import { adminPage, choices, optional, timezoneOf } from '../backend/screen.ts'
import { partnerRelationControl } from '../partner_backend/relation-control.ts'
import { accountOptions, accountRelationControl, taxRelationControl } from './relation-control.ts'
import { accountingScreenHelp } from './screens/help.tsx'
import { labelOf, optionsOf } from './screens/index.ts'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { randomUUID } from 'node:crypto'

/** Every accounting screen opens in the Accounting app: the rail lights it and the sidebar is its own. */
// Every accounting screen lights Accounting on the rail and carries its own guide in the
// content slot, so the guide follows fragment navigation.
export const accountingPage: typeof adminPage = (ctx, url, req, options) =>
  adminPage(ctx, url, req, {
    app: 'accounting',
    ...options,
    body: async (_, frame) => {
      const help = accountingScreenHelp(url, ctx.localeOf(url, req))
      return options.body(_, { ...frame, extras: { ...frame.extras, 'screen.help': help ?? undefined } })
    },
  })

export const crossSite = (req: Parameters<Route>[1]): boolean => {
  const origin = req.headers.origin as string | undefined
  if (!origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

/**
 * A cross-origin POST carries the signed-in user's session cookie without their
 * intent, and every write behind these routes acts on money, stock or customer
 * records. Refused the way user_backend, company_backend, oauth_backend,
 * product_backend and stock_backend already refuse it.
 */

export type AnyRow = Record<string, unknown>
export type Translator = ReturnType<ServeContext['translate']>

export const succeeded = (result: unknown): boolean => (result as { ok?: boolean }).ok === true

/**
 * What a rejected submission has to carry back to its own screen.
 *
 * A redirect to `?invalid=1` used to be the whole answer: it named no field, gave
 * no reason, and threw away everything the user had typed into a fifteen-field
 * invoice. The domain already answers with `{ field, code }`, so the screen can
 * say which control is wrong and why, and put the values back.
 */
export type Rejection = { messages: string[]; fields: Record<string, string>; values: Record<string, string> }

/** What the domain answers with when it refuses: a field, a code the screen translates. */
export type Issue = { field?: string; code?: string; message?: string; params?: Record<string, unknown> }

/** The numbered form a book follows under the company's accounting standard, when it names one. */
export const bookFormOf = (setup: AnyRow | null, book: string): string | null => {
  const form = (setup?.bookForms as Record<string, unknown> | null | undefined)?.[book]
  return typeof form === 'string' ? form : null
}

export const rejection = (result: unknown, _: Translator, form: Record<string, string>): Rejection => {
  const errors = ((result as { errors?: Issue[] } | null)?.errors ?? []).map((error) => ({
    field: error.field,
    text: error.code ? _(error.code, error.params) : (error.message ?? _('account_backend.error.invalid')),
  }))
  return {
    messages: errors.length ? errors.map((error) => error.text) : [_('account_backend.error.invalid')],
    fields: Object.fromEntries(
      errors.filter((error) => error.field).map((error) => [String(error.field), error.text]),
    ),
    values: form,
  }
}

/** Apply a rejection to the form that produced it: the reason inline, the value back. */
export const restore = (fields: FormField[], rejected?: Rejection): FormField[] =>
  rejected
    ? fields.map((field) => ({
        ...field,
        error: rejected.fields[field.name] ?? null,
        // A form body omits an unchecked box entirely, so absence is the value.
        value:
          field.type === 'checkbox'
            ? rejected.values[field.name] === '1'
            : (rejected.values[field.name] ?? ''),
      }))
    : fields

/**
 * The state a configuration form should show: what the user just submitted when it
 * was refused, the record being corrected when one is open, the defaults otherwise.
 */
export const formState = (fields: FormField[], row: AnyRow | null, rejected?: Rejection): FormField[] =>
  rejected ? restore(fields, rejected) : prefill(fields, row)

export const currencyOf = (companies: AnyRow[], shell: Frame): unknown =>
  companies.find((company) => company.id === shell.viewer?.company)?.currency

/**
 * A configuration list is also its own editor. `?edit=<id>` prefills the create
 * form with that row and posts back to the same id, so a mistyped account code or
 * a changed tax rate is a correction rather than a second row nobody can remove.
 */
export const editingId = (url: URL): string => url.searchParams.get('edit') ?? ''

export const editTarget = (rows: AnyRow[], url: URL): AnyRow | null => {
  const id = editingId(url)
  return id ? (rows.find((row) => String(row.id) === id) ?? null) : null
}

export const CUSTOMER_INVOICE_TYPES = ['out_invoice', 'out_refund', 'out_receipt'] as const

export const VENDOR_BILL_TYPES = ['in_invoice', 'in_refund', 'in_receipt'] as const

/** The value a field should show: what the row holds when editing, the default otherwise. */
const prefill = (fields: FormField[], row: AnyRow | null): FormField[] =>
  row
    ? fields.map((field) => {
        const held = row[field.name]
        if (held === undefined) return field
        if (field.type === 'checkbox') return { ...field, value: held === true }
        return { ...field, value: held === null ? '' : String(held) }
      })
    : fields

/** The id a config POST writes to: the edited row, or a fresh one. */
export const targetId = (url: URL): string => editingId(url) || randomUUID()

/**
 * The account name in the reader's language.
 *
 * A bundled chart carries the statutory name in both languages; anything the
 * company added itself has only the one it was typed in.
 */
export const accountName = (_: Translator, account: AnyRow): string =>
  String((_.locale.startsWith('en') && account.nameEn) || account.name)

/** One set of functions behind every accounting list's bar. */
export const accountSearchFunctions = {
  apply: 'account_backend.applySearchFilter',
  saveFavorite: 'account_backend.saveSearchFavorite',
  deleteFavorite: 'account_backend.deleteSearchFavorite',
  setDefaultFavorite: 'account_backend.setDefaultSearchFavorite',
}

/**
 * How a group header reads. Every enumerated field on these lists is labelled
 * by a selection group whose name is the field's own, bar the two that differ.
 */
export const accountGroupLabel = (_: Translator, key: string, value: unknown): string => {
  const raw = value == null ? '' : String(value)
  if (key === 'active') return raw === 'false' ? _('account_backend.archived') : _('account_backend.active')
  if (!raw) return _('backend.chrome.groupEmpty')
  const selection =
    key === 'action'
      ? 'auditAction'
      : key === 'subjectType'
        ? 'auditSubject'
        : key === 'state' || key === 'moveType'
          ? 'moveState'
          : key === 'paymentState'
            ? 'paymentState'
            : key === 'type'
              ? 'journalType'
              : key
  const label = labelOf(_, selection, raw)
  return label === raw && key === 'moveType' ? labelOf(_, 'moveType', raw) : label
}

/** The slice of a narrowed list the reader's page shows, and its pager. */
export const listPage = <R>(
  url: URL,
  rows: readonly R[],
  grouped: boolean,
): { rows: R[]; pager: ReturnType<typeof pager> | null } => {
  if (grouped) return { rows: [], pager: null }
  const page = pageOf(url)
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return { rows: shown, pager: pager(url, page, shown.length, rows.length) }
}

export const accountChoices = (_: Translator, rows: AnyRow[], empty = false) => [
  ...(empty ? [{ value: '', label: '—' }] : []),
  ...rows.map((row) => ({ value: String(row.id), label: `${String(row.code)} · ${accountName(_, row)}` })),
]

export const accountLabel = (_: Translator, rows: AnyRow[], id: unknown): string => {
  const held = rows.find((row) => String(row.id) === String(id))
  return held ? `${String(held.code)} · ${accountName(_, held)}` : String(id ?? '')
}

// Opening an accounting screen sets up the company's books for someone who may; a reader only reads.
export const initializeBooks = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1]) => {
  if (await ctx.allows('account.initializeCompany', url, req))
    await ctx.call('account.initializeCompany', {}, url, req)
}

export const common = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1]) => {
  await initializeBooks(ctx, url, req)
  const [accounts, journals, taxes, terms, partners, companies, templates, units] = (await Promise.all([
    ctx.call('account.listAccounts', {}, url, req),
    ctx.call('account.listJournals', {}, url, req),
    ctx.call('account.listTaxes', {}, url, req),
    ctx.call('account.listPaymentTerms', {}, url, req),
    ctx.call('partner.listPartners', {}, url, req),
    ctx.call('company.listCompanies', {}, url, req),
    ctx.call('product.listTemplates', { withVariants: true }, url, req),
    ctx.call('uom.listUnits', {}, url, req),
  ])) as [AnyRow[], AnyRow[], AnyRow[], AnyRow[], AnyRow[], AnyRow[], AnyRow[], AnyRow[]]
  const companyPartners = new Set(companies.map((company) => company.partnerId))
  return {
    accounts,
    companies,
    journals,
    taxes,
    terms,
    partners: partners.filter((partner) => !companyPartners.has(partner.id)),
    templates,
    units,
  }
}

export const invoiceFields = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  _: Translator,
  data: Awaited<ReturnType<typeof common>>,
  types: readonly string[],
  values?: Record<string, string>,
): Promise<FormField[]> => {
  const customer = types.every((type) => type.startsWith('out_'))
  const journals = data.journals.filter((journal) => journal.type === (customer ? 'sale' : 'purchase'))
  const lineTypes = customer
    ? ['income', 'income_other']
    : ['expense', 'expense_other', 'expense_depreciation', 'expense_direct_cost']
  const lineAccounts = data.accounts.filter((account) => lineTypes.includes(String(account.accountType)))
  const counterpartAccounts = data.accounts.filter(
    (account) => account.accountType === (customer ? 'asset_receivable' : 'liability_payable'),
  )
  const typeTaxUse = customer ? 'sale' : 'purchase'
  // The tax pickers offer the rates in effect on the invoice date, which starts at today in the
  // viewer's time zone; changing the date reloads them.
  const invoiceDate =
    values?.invoiceDate ||
    new Intl.DateTimeFormat('en-CA', { timeZone: await timezoneOf(ctx, url, req) }).format(new Date())
  const taxes = (await ctx.call('account.listTaxes', { typeTaxUse, on: invoiceDate }, url, req)) as AnyRow[]
  const taxControl = (name: 'taxId' | 'secondTaxId', label: string) =>
    taxRelationControl(ctx, url, req, _, {
      id: `invoice-${name}:${types.join('-')}`,
      name,
      label,
      taxes: taxes.map((tax) => ({ value: String(tax.id), label: String(tax.name) })),
      allowEmpty: true,
      typeTaxUse,
      dateField: 'invoiceDate',
      value: values?.[name],
    })
  const variants = data.templates.flatMap((template) =>
    ((template.variants as AnyRow[] | undefined) ?? []).map((variant) => ({
      value: String(variant.id),
      label: `${String(template.name)}${variant.defaultCode ? ` · ${String(variant.defaultCode)}` : ''}`,
    })),
  )
  return [
    {
      name: 'journalId',
      label: _('account_backend.field.journalId'),
      type: 'select',
      options: choices(journals),
      required: true,
    },
    {
      name: 'moveType',
      label: _('account_backend.field.moveType'),
      type: 'select',
      options: optionsOf(_, 'moveType', types),
    },
    {
      name: 'partnerId',
      label: _('account_backend.field.partnerId'),
      type: 'select',
      options: choices(data.partners),
      control: await partnerRelationControl(ctx, url, req, _, {
        id: 'invoice-partner',
        role: customer ? 'customer' : 'supplier',
        partners: data.partners as Array<{ id: string; name: string; ref?: string | null }>,
        fieldLabel: _('account_backend.field.partnerId'),
        title: _('account_backend.relation.partners'),
        required: true,
        value: values?.partnerId,
      }),
      required: true,
    },
    { name: 'invoiceDate', label: _('account_backend.field.invoiceDate'), type: 'date', value: invoiceDate },
    {
      name: 'paymentTermId',
      label: _('account_backend.field.paymentTermId'),
      type: 'select',
      options: choices(data.terms, true),
    },
    {
      name: 'invoiceDateDue',
      label: _('account_backend.field.invoiceDateDue'),
      type: 'date',
      readOnlyWhen: 'paymentTermId',
      help: _('account_backend.field.invoiceDateDueHint'),
    },
    { name: 'ref', label: _('account_backend.field.ref') },
    { name: 'description', label: _('account_backend.field.description'), required: true },
    {
      name: 'productId',
      label: _('account_backend.field.productId'),
      type: 'select',
      options: [{ value: '', label: '—' }, ...variants],
    },
    {
      name: 'productUomId',
      label: _('account_backend.field.productUomId'),
      type: 'select',
      options: choices(data.units, true),
    },
    {
      name: 'quantity',
      label: _('account_backend.field.quantity'),
      type: 'decimal',
      value: 1,
      required: true,
    },
    {
      name: 'priceUnit',
      label: _('account_backend.field.priceUnit'),
      type: 'decimal',
      numberLocale: 'inherit',
      value: 0,
      required: true,
    },
    { name: 'discount', label: _('account_backend.field.discount'), type: 'decimal', value: 0 },
    // Both accounts are answers the configuration already has: the product's
    // category or the company default decides the first, the partner or the
    // company default the second. The field stays, because an unusual document
    // still needs to be able to say otherwise — it just no longer has to.
    {
      name: 'lineAccountId',
      label: _('account_backend.field.lineAccountId'),
      type: 'select',
      options: accountChoices(_, lineAccounts, true),
      help: _('account_backend.field.lineAccountIdHint'),
      control: await accountRelationControl(ctx, url, req, _, {
        id: `invoice-line-account:${types.join('-')}`,
        name: 'lineAccountId',
        label: _('account_backend.field.lineAccountId'),
        accounts: accountOptions(lineAccounts),
        accountTypes: customer ? ['income*'] : ['expense*'],
        allowEmpty: true,
        value: values?.lineAccountId,
      }),
    },
    {
      name: 'counterpartAccountId',
      label: _('account_backend.field.counterpartAccountId'),
      type: 'select',
      options: accountChoices(_, counterpartAccounts, true),
      help: _('account_backend.field.counterpartAccountIdHint'),
      control: await accountRelationControl(ctx, url, req, _, {
        id: `invoice-counterpart:${types.join('-')}`,
        name: 'counterpartAccountId',
        label: _('account_backend.field.counterpartAccountId'),
        accounts: accountOptions(counterpartAccounts),
        accountTypes: [customer ? 'asset_receivable' : 'liability_payable'],
        allowEmpty: true,
        value: values?.counterpartAccountId,
      }),
    },
    {
      name: 'taxId',
      label: _('account_backend.field.taxId'),
      type: 'select',
      options: choices(taxes, true),
      control: await taxControl('taxId', _('account_backend.field.taxId')),
    },
    {
      // Import duty and import VAT are two taxes on one line: the duty carries
      // `includeBaseAmount`, so the VAT is computed on the base plus the duty.
      name: 'secondTaxId',
      label: _('account_backend.field.secondTaxId'),
      type: 'select',
      options: choices(taxes, true),
      help: _('account_backend.field.secondTaxIdHint'),
      control: await taxControl('secondTaxId', _('account_backend.field.secondTaxId')),
    },
    {
      name: 'taxAccountId',
      label: _('account_backend.field.taxAccountId'),
      type: 'select',
      options: accountChoices(_, data.accounts, true),
      control: await accountRelationControl(ctx, url, req, _, {
        id: `invoice-tax-account:${types.join('-')}`,
        name: 'taxAccountId',
        label: _('account_backend.field.taxAccountId'),
        accounts: accountOptions(data.accounts),
        allowEmpty: true,
        value: values?.taxAccountId,
      }),
      help: _('account_backend.field.taxAccountIdHint'),
    },
  ]
}

export const createInvoice = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
): Promise<{ location: string } | { rejected: Rejection }> => {
  const form = await readForm(req)
  // The taxes apply in their configured sequence, not in the order the two
  // selects happen to sit on the page.
  const taxIds = [form.taxId, form.secondTaxId].filter(
    (id, at, all): id is string => Boolean(id) && all.indexOf(id) === at,
  )
  const id = form.id || randomUUID()
  const result = await ctx.call(
    'account.createInvoice',
    {
      id,
      journalId: form.journalId ?? '',
      moveType: form.moveType ?? '',
      partnerId: form.partnerId ?? '',
      ...optional(form, 'invoiceDate'),
      ...(form.invoiceDate ? { accountingDate: form.invoiceDate, documentDate: form.invoiceDate } : {}),
      ...optional(form, 'paymentTermId'),
      // A term computes the due date; only a document without one sends its own.
      ...(form.paymentTermId ? {} : optional(form, 'invoiceDateDue')),
      ...optional(form, 'ref'),
      description: form.description ?? '',
      ...optional(form, 'productId'),
      ...optional(form, 'productUomId'),
      quantity: form.quantity || '1',
      priceUnit: form.priceUnit || '0',
      discount: form.discount || '0',
      // Left blank, the domain resolves them from the category, the partner and
      // the company defaults — so blank must arrive as absent, not as ''.
      ...optional(form, 'lineAccountId'),
      ...optional(form, 'counterpartAccountId'),
      ...(taxIds.length ? { taxIds } : {}),
      ...optional(form, 'taxAccountId'),
    },
    url,
    req,
  )
  if (!succeeded(result))
    return { rejected: rejection(result, ctx.translate(ctx.localeOf(url, req)), { ...form, id }) }
  // A new invoice is a draft that still has to be posted, so the reader goes to it
  // rather than back to a list where it is one unnamed row among many.
  const record = encodeURIComponent(id)
  const path = String(form.moveType ?? '').startsWith('out_')
    ? `/admin/accounting/customer-invoices/${record}`
    : `/admin/accounting/vendor-bills/${record}`
  return { location: inScope(url, path) }
}
